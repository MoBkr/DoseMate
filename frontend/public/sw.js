/* PharmaChat service worker — handles background Web Push reminders. */

self.addEventListener("push", (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch (e) {
    data = { title: "PharmaChat", body: event.data ? event.data.text() : "" }
  }

  const title = data.title || "💊 Medication reminder"
  const options = {
    body: data.body || "It's time to take your medicine.",
    icon: "/favicon.svg",
    badge: "/favicon.svg",
    tag: data.dose_id ? `dose-${data.dose_id}` : "pharmachat-reminder",
    data: { url: data.url || "/today", dose_id: data.dose_id || null },
    actions: [
      { action: "taken", title: "✅ Taken" },
      { action: "open", title: "Open" },
    ],
    requireInteraction: true,
  }

  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener("notificationclick", (event) => {
  event.notification.close()
  const targetUrl = (event.notification.data && event.notification.data.url) || "/today"

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          client.focus()
          client.postMessage({ type: "navigate", url: targetUrl })
          return
        }
      }
      if (clients.openWindow) return clients.openWindow(targetUrl)
    })
  )
})
