# API spec — connected flows (23 Nov 2026)

These are the endpoints the website and the mobile app now call to close the 11 cross-role gaps found in the flow check.
The frontend screens are built. **Backend team: please implement the ❌ endpoints. The ✅ ones already exist and only need the noted change, if any.**

All website calls go to `/api/...` with `Authorization: Bearer <token>` and `X-Branch-ID`, like every other screen.
Parent-app calls go to `/api/parent/students/{student_id}/...` with the parent token, and must check that the student belongs to the signed-in parent (`owned_student`).
Every list should be branch-scoped (`branch_scope`).

When an endpoint is missing, the website shows a yellow "waiting for server" note instead of an error, so you can ship these one at a time.

---

## 1. Homework: parent proof → teacher check → parent sees the verdict

| | Endpoint | Status |
|---|---|---|
| Parent uploads a photo | `POST /api/parent/students/{id}/homework/{hw}/evidence` (multipart `file`) | ✅ exists |
| Teacher register | `GET /api/homework/{hw}/register` | ✅ exists |
| Teacher verdict | `PUT /api/homework/{hw}/students/{student}/review` `{status: Verified \| Needs Correction \| Exempted, feedback}` | ✅ exists |
| Parent homework list | `GET /api/parent/students/{id}/homework` | ⚠️ change |

**Change needed:** each homework item in the parent list must also return the fields below. The app shows the verdict and the teacher's note to the parent.

```json
{ "workflow_status": "Verified", "teacher_feedback": "Neat work", "evidence": [{"name": "page1.jpg", "url": "..."}], "reviewed_at": "..." }
```

When `review` sets **Needs Correction**, also queue a parent notification ("Homework returned: <title>"). Do the same for **Verified** ("Homework checked").

## 2. Parent help desk: show the school's reply

| | Endpoint | Status |
|---|---|---|
| Staff reply | `PUT /api/parent-center/help-requests/{id}` `{status, resolution}` | ✅ exists |
| Parent list | `GET /api/parent/students/{id}/help-requests` | ⚠️ change |

**Change needed:** return `resolution` to the parent as `reply`. Today it only reaches the staff side.

## 3. Parent ↔ school messages (both directions) ❌

Used by the website **Parent Messages** page (`/parent-messages`), the teacher app **Parent messages**, and the parent app **Contact school**.

```
GET  /api/parent-center/messages?status=Open|Resolved     → [Conversation]   (staff; teachers see only their classes)
POST /api/parent-center/messages                           {student_id, subject, message} → Conversation   (staff starts a thread)
POST /api/parent-center/messages/{id}/reply                {text} → Conversation
PUT  /api/parent-center/messages/{id}/status               {status: Open|Resolved} → Conversation

GET  /api/parent/students/{id}/conversations               → [Conversation]   (parent)
POST /api/parent/students/{id}/conversations               {department, subject, message} → Conversation
POST /api/parent/students/{id}/conversations/{cid}/reply   {text} → Conversation
```

```json
Conversation = {
  "id": "MSG-…", "student_id": "…", "student_name": "…", "class_name": "Class 11", "section": "B",
  "parent_name": "…", "department": "Class teacher | Accounts office | Transport desk | Parent relations",
  "from": "parent | school", "sent_by": "Dr. Anita Rao",
  "subject": "…", "message": "…", "status": "Open | Replied | Resolved",
  "replies": [{"by": "…", "role": "parent | teacher | admin | …", "text": "…", "at": "ISO"}],
  "created": "ISO", "updated": "ISO"
}
```

Routing:
- Class teacher messages → that class's class teacher and subject teachers.
- Accounts office → fee manager.
- Transport desk and Parent relations → admin.

A school reply must queue a parent notification. Parents must never see staff phone numbers.

## 4. Offline payment proof ⚠️

The website **Parent App Center → Payment proofs** already reviews them (`GET /api/parent-center/payment-proofs`, `PUT …/{id}/status` ✅). The parent app now has an **Upload payment proof** form, so it needs:

```
POST /api/parent/uploads/payment-proof                     (multipart file)   ✅ exists → returns file url
POST /api/parent/students/{id}/payment-proofs              ❌ new
     {fee_id?, fee_title, amount, mode: "Bank transfer|UPI|Cheque|Cash deposit", reference, paid_on: "YYYY-MM-DD", file_url}
     → creates a payment_proofs record with status "Pending Review"
GET  /api/parent/students/{id}/payment-proofs              ❌ new → the parent's proofs with status and review note
```

## 5. Certificate requests ❌

The parent app requests bonafide, TC or study certificates. The website **Certificates** page now has a **Requests from parents** panel.

```
GET  /api/parent-center/certificate-requests               → [{id, student_id, student_name, class_name, section, parent_name, type, purpose, status, note, requested_on}]
PUT  /api/parent-center/certificate-requests/{id}          {status: Approved|Rejected|Ready to collect|Collected, note}
POST /api/parent/students/{id}/certificate-requests        {type, purpose}       (parent)
GET  /api/parent/students/{id}/certificate-requests                              (parent)
```

The request flow is **Requested → Approved → Ready to collect → Collected**, or **Rejected** (with a note). Notify the parent on every change.

## 6. Hostel outpass ❌

The website **Hostel** page now has an **Outpass requests** panel.

```
GET  /api/parent-center/outpasses                          → [{id, student_id, student_name, class_name, section, room, from, to, reason, status, note}]
PUT  /api/parent-center/outpasses/{id}                     {status: Approved|Rejected|Returned, note}
POST /api/parent/students/{id}/outpasses                   {from, to, reason}     (parent; status "Pending")
GET  /api/parent/students/{id}/outpasses
```

## 7. Survey answers ❌

The website **Surveys** cards now have a **See answers** button.

```
GET  /api/parent-center/survey-responses?survey_id=…       → [{id, survey_id, parent_name, student_name, submitted, answers: [{question, answer}]}]
POST /api/parent/students/{id}/surveys/{survey_id}/answers {answers: [{question, answer}]}   (parent)
```

Note: surveys themselves are still saved only in the browser on the website. To have parents receive them, add `GET/POST /api/surveys` and switch the Surveys page to it.

## 8. PTM slots ❌

Website **PTM Slots** page (`/ptm`), teacher app **PTM slots**, parent app **Book PTM slot**.

```
GET    /api/ptm-slots?date=YYYY-MM-DD&class_name=&section=  → [Slot]
POST   /api/ptm-slots      {class_name, section, date, start_time "HH:MM", end_time, slot_minutes, mode}
                            → splits the window into slots and returns [Slot]. teacher_id comes from the signed-in teacher; admin may pass teacher_id.
DELETE /api/ptm-slots/{id}  → if booked, notify the parent that it was cancelled
GET    /api/parent/students/{id}/ptm-slots                   (parent: open slots for the child's class)
POST   /api/parent/students/{id}/ptm-slots/{slot}/book      (parent)
```

```json
Slot = {"id": "…", "class_name": "…", "section": "…", "date": "YYYY-MM-DD", "start_time": "15:30", "end_time": "15:40",
        "teacher_id": "…", "teacher_name": "…", "mode": "In person|Video call|Phone call",
        "status": "Open|Booked", "booked_by": "parent name", "student_name": "…"}
```

## 9. Class diary ❌

Website **Class Diary** page (`/class-diary`), teacher app **Classroom diary**, parent app **Class diary**.

```
GET  /api/class-diary?class_name=&section=&date=           → [{id, class_name, section, date, subject, taught, note, teacher_name, created}]
POST /api/class-diary      {class_name, section, date, subject, taught, note}
GET  /api/parent/students/{id}/class-diary                  (parent: the child's class only)
```

## 10. Director approvals ❌

Website **Approvals** page (`/approvals`) for director and admin, and the director app **Approvals**. One list for every request that needs the director:

```
GET /api/director-approvals?status=Pending|Approved|Rejected  → [Approval]
PUT /api/director-approvals/{id}/decision                     {decision: Approved|Rejected, note}  (director; note required for Rejected)
```

```json
Approval = {"id": "…", "type": "Fee change|Fee concession|Academic year change|Student promotion|Student deletion|Purchase|Staff leave|Transport safety|Other",
            "title": "…", "requested_by": "…", "requested_at": "ISO", "current": "…", "proposed": "…",
            "reason": "…", "impact": "…", "status": "Pending|Approved|Rejected",
            "decided_by": "…", "decided_at": "ISO", "decision_note": "…", "source_id": "id of the original request"}
```

Feed this list from the requests that already exist:
- fee edit "Request Director Approval"
- `academic-year-change-request`
- `student-promotion-request`
- `student-deletion-requests`
- the transport `notifications/director-approval`
- purchase approvals
- leadership staff leave

Approving here must apply the original change, just as the current confirm endpoints do.

The director app contract has `/api/v1/director/approvals`. It must return the same records as the website endpoint, or point both at one route.

---

### Not done in this round

- **Live bus tracking.** This needs a source on the bus: a driver mode in the app, or the Arya Omnitalk GPS integration in `docs/`. It's a separate project.
- **The mobile app still runs on sample data.** All the new app screens go through `OrisonRepository`, so they work as soon as a live repository calls the endpoints above.
