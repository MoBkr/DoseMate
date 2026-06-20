"""DDI-aware medication schedule generator.

Pass A: use the existing Groq LLM (agents.llm) to extract structured dosing
        (doses/day + meal timing) from each drug's record, with a regex fallback.
Pass B: deterministic clock placement honouring meal relations, then a
        constraint-relaxation pass that enforces Drug-Drug Interaction gaps.

The output is a clean timeline plus DDI warnings; nothing here calls the DB.
The router persists the result as ScheduleEntry rows.
"""

import json
import re
from typing import List, Dict, Optional

import medication_data
from prompt import EXTRACT_PROMPT

# Meal / day anchors (24h "HH:MM")
MEAL_ANCHORS = {
    "breakfast": "08:00",
    "lunch": "13:00",
    "dinner": "19:00",
    "bedtime": "22:00",
}

# Even-spread templates by dose count, within waking hours.
EVEN_TEMPLATES = {
    1: ["09:00"],
    2: ["09:00", "21:00"],
    3: ["08:00", "14:00", "20:00"],
    4: ["08:00", "13:00", "18:00", "22:00"],
}

WAKE_START = 7 * 60     # 07:00 in minutes
WAKE_END = 23 * 60      # 23:00 in minutes

_NUMBER_WORDS = {
    "once": 1, "one": 1,
    "twice": 2, "two": 2,
    "three": 3, "thrice": 3,
    "four": 4,
}


# --------------------------------------------------------------------------- #
# helpers
# --------------------------------------------------------------------------- #
def _to_min(hhmm: str) -> int:
    h, m = hhmm.split(":")
    return int(h) * 60 + int(m)


def _to_hhmm(minutes: int) -> str:
    minutes = max(0, min(24 * 60 - 1, minutes))
    return f"{minutes // 60:02d}:{minutes % 60:02d}"


def _fallback_frequency(rec: dict) -> int:
    """Infer doses/day from usual_adult_frequency text when the LLM/JSON fails."""
    freq = (rec.get("usual_adult_frequency") or "").lower()

    # "N times daily"
    m = re.search(r"(\d+)\s*(?:to\s*\d+\s*)?times?\s+(?:a\s+day|daily|per\s+day)", freq)
    if m:
        return max(1, int(m.group(1)))

    for word, n in _NUMBER_WORDS.items():
        if word in freq:
            return n

    doses = rec.get("doses_per_day")
    if isinstance(doses, int) and doses > 0:
        return doses
    return 1


def _extract_dosing(rec: dict) -> dict:
    """Pass A — LLM structured extraction with defensive parsing + fallback."""
    payload = {
        "drug_name": rec.get("drug_name"),
        "usual_adult_dose": rec.get("usual_adult_dose"),
        "usual_adult_frequency": rec.get("usual_adult_frequency"),
        "doses_per_day": rec.get("doses_per_day"),
        "meal_relation": rec.get("meal_relation"),
        "administration_instructions": rec.get("administration_instructions"),
    }

    try:
        # lazy import so importing this module doesn't load the heavy AI stack
        from agents import llm
        from langchain_core.messages import SystemMessage, HumanMessage
        messages = [
            SystemMessage(content=EXTRACT_PROMPT),
            HumanMessage(content=json.dumps(payload, ensure_ascii=False)),
        ]
        raw = llm.invoke(messages).content.strip()
        if raw.startswith("```"):
            raw = raw.strip("`").replace("json", "", 1).strip()
        parsed = json.loads(raw)
        dpd = parsed.get("doses_per_day")
        if not isinstance(dpd, int) or dpd < 1 or dpd > 6:
            dpd = _fallback_frequency(rec)
        return {
            "doses_per_day": dpd,
            "meal_timing": parsed.get("meal_timing") or [],
            "spacing_hint": parsed.get("spacing_hint") or "even",
            "notes": parsed.get("notes") or "",
        }
    except Exception as e:
        print(f"[schedule] LLM extraction failed for {rec.get('drug_name')}: {e}")
        return {
            "doses_per_day": _fallback_frequency(rec),
            "meal_timing": [],
            "spacing_hint": "meals" if _meal_anchor_for(rec) else "even",
            "notes": rec.get("meal_relation") or "",
        }


def _meal_anchor_for(rec: dict) -> Optional[str]:
    """Pick the meal this drug is bound to, if any, from meal_relation text."""
    meal = (rec.get("meal_relation") or "").lower()
    if not meal:
        return None
    if "evening" in meal or "dinner" in meal or "night" in meal:
        return "dinner"
    if "bedtime" in meal or "before bed" in meal:
        return "bedtime"
    if "morning" in meal or "breakfast" in meal:
        return "breakfast"
    if "with meal" in meal or "with food" in meal or "with meals" in meal:
        return "breakfast"  # generic meal-bound -> start at breakfast, spread across meals
    return None


def _place_times(rec: dict, dosing: dict) -> List[Dict]:
    """Pass B step 1 — assign clock times + meal notes for one drug."""
    dpd = dosing["doses_per_day"]
    meal_bound = dosing.get("spacing_hint") == "meals" or _meal_anchor_for(rec)
    meal_relation = rec.get("meal_relation") or ""

    meal_order = ["breakfast", "lunch", "dinner", "bedtime"]
    times = []

    if meal_bound:
        anchor = _meal_anchor_for(rec) or "breakfast"
        if dpd == 1:
            chosen = [anchor]
        else:
            start = meal_order.index(anchor) if anchor in meal_order else 0
            chosen = []
            i = start
            while len(chosen) < dpd and i < len(meal_order):
                chosen.append(meal_order[i])
                i += 1
            # if not enough meal slots, pad with even template tail
            while len(chosen) < dpd:
                chosen.append("dinner")
        for meal in chosen:
            times.append({
                "time": MEAL_ANCHORS[meal],
                "drug_name": rec.get("drug_name"),
                "meal_note": f"with {meal}" if meal != "bedtime" else "at bedtime",
                "meal_locked": True,
            })
    else:
        template = EVEN_TEMPLATES.get(dpd, EVEN_TEMPLATES[4] if dpd >= 4 else EVEN_TEMPLATES[1])
        note = "with food" if "food" in meal_relation.lower() else None
        for t in template[:dpd] if dpd <= 4 else _spread(dpd):
            times.append({
                "time": t,
                "drug_name": rec.get("drug_name"),
                "meal_note": note,
                "meal_locked": False,
            })

    return times


def _spread(n: int) -> List[str]:
    """Evenly spread n doses across waking hours (used for dpd > 4)."""
    if n <= 1:
        return ["09:00"]
    span = WAKE_END - WAKE_START
    step = span // (n - 1)
    return [_to_hhmm(WAKE_START + i * step) for i in range(n)]


def _enforce_ddi_gaps(timeline: List[Dict], warnings: List[Dict]) -> None:
    """Pass B step 2 — shift movable doses so interacting drugs are spaced apart.

    Mutates `timeline` in place. Only acts on pairs with a numeric
    recommended_gap_hours; null-gap high-severity pairs stay as warnings only.
    """
    gap_pairs = [
        (w["drug_a"], w["drug_b"], w["recommended_gap_hours"])
        for w in warnings
        if isinstance(w.get("recommended_gap_hours"), (int, float))
        and w["recommended_gap_hours"]
    ]
    if not gap_pairs:
        return

    for _ in range(40):  # bounded relaxation
        moved = False
        for a, b, gap_h in gap_pairs:
            gap_min = int(gap_h * 60)
            a_doses = [d for d in timeline if d["drug_name"] == a]
            b_doses = [d for d in timeline if d["drug_name"] == b]
            for da in a_doses:
                for db_ in b_doses:
                    diff = abs(_to_min(da["time"]) - _to_min(db_["time"]))
                    if diff < gap_min:
                        # move the movable one later; prefer moving non-locked
                        movable = db_ if not db_["meal_locked"] else (
                            da if not da["meal_locked"] else None
                        )
                        if movable is None:
                            continue  # both locked -> leave as warning
                        anchor = db_ if movable is da else da
                        new_min = _to_min(anchor["time"]) + gap_min
                        if new_min > WAKE_END:
                            new_min = _to_min(anchor["time"]) - gap_min
                        if new_min < WAKE_START:
                            continue
                        movable["time"] = _to_hhmm(new_min)
                        moved = True
        if not moved:
            break

    # mark which warnings ACTUALLY ended up satisfying their required gap
    for w in warnings:
        gap = w.get("recommended_gap_hours")
        if not (isinstance(gap, (int, float)) and gap):
            w["applied_gap"] = False
            continue
        gap_min = int(gap * 60)
        a_doses = [d for d in timeline if d["drug_name"] == w["drug_a"]]
        b_doses = [d for d in timeline if d["drug_name"] == w["drug_b"]]
        if not a_doses or not b_doses:
            w["applied_gap"] = False
            continue
        min_diff = min(
            abs(_to_min(da["time"]) - _to_min(db_["time"]))
            for da in a_doses for db_ in b_doses
        )
        w["applied_gap"] = min_diff >= gap_min


# --------------------------------------------------------------------------- #
# public API
# --------------------------------------------------------------------------- #
def generate_schedule(drug_names: List[str]) -> dict:
    """Build a DDI-aware daily schedule from a list of canonical drug names.

    Returns: {"timeline": [{time, drug_name, meal_note}], "warnings": [...],
              "per_drug": {drug_name: dosing_info}}
    """
    timeline: List[Dict] = []
    per_drug: Dict[str, dict] = {}

    for name in drug_names:
        rec = medication_data.resolve_drug(name)
        if not rec:
            continue
        dosing = _extract_dosing(rec)
        per_drug[rec.get("drug_name")] = dosing
        timeline.extend(_place_times(rec, dosing))

    warnings = medication_data.find_ddi_pairs(drug_names)
    _enforce_ddi_gaps(timeline, warnings)

    # sort by time, drop internal flag
    timeline.sort(key=lambda d: _to_min(d["time"]))
    clean = [
        {"time": d["time"], "drug_name": d["drug_name"], "meal_note": d.get("meal_note")}
        for d in timeline
    ]

    return {"timeline": clean, "warnings": warnings, "per_drug": per_drug}
