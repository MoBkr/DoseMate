"""One-time builder for the chat's ChromaDB vector store.

Replicates notebook.ipynb ingestion exactly (same chunking, same embedding
model, default collection) so agents.py can retrieve from ./chroma_db.

    python build_chroma.py
"""

import json
import sys

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:
    pass

from langchain_core.documents import Document
from langchain_huggingface.embeddings import HuggingFaceEmbeddings
from langchain_chroma import Chroma

with open("medicines.json", "r", encoding="utf-8") as f:
    data = json.load(f)


def make_chunks(drug):
    name = drug["drug_name"]
    prefix = f"Drug: {name} ({drug['drug_class']})"
    sources = json.dumps(drug.get("sources", []))
    meta = {"drug_name": name, "sources": sources}

    uses = "\n- ".join(drug["uses"])
    indications = "\n- ".join(drug["indications"])
    common_side_effects = "\n- ".join(drug["common_side_effects"])
    serious_side_effects = "\n- ".join(drug["serious_side_effects"])
    warnings = "\n- ".join(drug["warnings"])
    contraindications = "\n- ".join(drug["contraindications"])
    monitoring_requirements = "\n- ".join(drug["monitoring_requirements"])
    patient_counseling_points = "\n- ".join(drug["patient_counseling_points"])

    disease_interactions = "\n- ".join(
        f"{d['disease_or_condition']}: {d['description']}" for d in drug["drug_disease_interactions"]
    )
    drug_interactions = "\n- ".join(
        f"{d['interacting_drug']}: {d['description']}" for d in drug["major_drug_interactions"]
    )
    food_interactions = "\n- ".join(
        f"{d['food_or_beverage']}: {d['description']}" for d in drug["drug_food_interactions"]
    )

    chunks = [
        Document(page_content=f"{prefix} | Uses: {uses} | Indications: {indications}", metadata={**meta, "chunk_type": "uses"}),
        Document(page_content=f"{prefix} | Common side effects: {common_side_effects} | Serious: {serious_side_effects}", metadata={**meta, "chunk_type": "side_effects"}),
        Document(page_content=f"{prefix} | Warnings: {warnings} | Contraindications: {contraindications} | Disease interactions: {disease_interactions}", metadata={**meta, "chunk_type": "warnings"}),
        Document(page_content=f"{prefix} | Dose: {drug['usual_adult_dose']} | Frequency: {drug['usual_adult_frequency']} | Administration: {drug['administration_instructions']} | Missed dose: {drug['missed_dose_instructions']} | Storage: {drug['storage_instructions']}", metadata={**meta, "chunk_type": "dosage"}),
        Document(page_content=f"{prefix} | Drug interactions: {drug_interactions} | Food interactions: {food_interactions}", metadata={**meta, "chunk_type": "interactions"}),
        Document(page_content=f"{prefix} | Monitoring: {monitoring_requirements} | Counseling: {patient_counseling_points}", metadata={**meta, "chunk_type": "monitoring"}),
    ]

    for symptom in drug.get("symptom_related_information", []):
        chunks.append(Document(
            page_content=f"{prefix} | Symptom: {symptom['symptom']} | {symptom['possible_relation_to_drug']}",
            metadata={**meta, "chunk_type": "symptom"},
        ))

    return chunks


def main():
    chunks = []
    for drug in data:
        chunks.extend(make_chunks(drug))
    print(f"Built {len(chunks)} chunks from {len(data)} drugs. Embedding…")

    embeddings = HuggingFaceEmbeddings(model_name="sentence-transformers/all-MiniLM-L6-v2")
    Chroma.from_documents(
        documents=chunks,
        embedding=embeddings,
        persist_directory="./chroma_db",
    )
    print("ChromaDB built at ./chroma_db")


if __name__ == "__main__":
    main()
