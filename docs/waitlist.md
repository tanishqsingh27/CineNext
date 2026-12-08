# Sold-out show waitlist

Open a fully booked show's seat selector to join the queue. Login and explicit consent to automatic simulated payment are required. Each customer can request one ticket per show, accepting any released seat at its listed price. A show with temporary seat holds is not yet fully booked.

My tickets displays queue position, lets a waiting customer leave, and links to the allocated ticket. It refreshes queue state every five seconds while open. No email or push delivery is implemented.

Cancellation releases seats and assigns them to waiting customers in ascending join sequence within the same MongoDB transaction. Each allocation creates a confirmed booking, QR ticket, simulated payment record and audit event. Duplicate joins return the same entry; cancelled entries can rejoin at the back. A fulfilled entry cannot rejoin. Ordinary ticket cancellation remains available after allocation.

Queues close 30 minutes before the show, matching the cancellation cutoff. Archived shows are not allocated. Existing customer data is not migrated or seeded.

Authenticated endpoints:
- POST /api/v1/showtimes/{id}/waitlist
- GET /api/v1/waitlist
- DELETE /api/v1/waitlist/{id}

Verification: 29 backend tests and 28 frontend tests passed, plus frontend production build. Backend integration uses a disposable MongoDB database; includes queue order, duplicate joining, cross-user access denial, repeated cancellation, and ticket ownership.
