# Biometric Attendance for Teachers and Staff: Study and Plan

Status: study and planning only. No code was written or changed. Date: 2026-11-25.
Scope: teachers and staff only (not students). Devices: eSSL / ZKTeco face + fingerprint, cloud "push" (ADMS / iclock) mode.

## 10-line summary

1. Staff and teachers already exist as masters (`staff`, `teachers` collections in `backend/server.py`). Only `staff` has a `biometric_id` field, and nothing uses it. Teachers have none.
2. Staff/teacher attendance already exists, but it is a **manual daily register** (`attendance_records`, `POST /api/attendance/mark`). It has **no punch time, hours or device fields**.
3. Leave exists (`leaves` collection, approve/reject flow). It has no leave types list or balances.
4. Payroll exists (`/api/hr/payroll/run`) but has **no absence or late deduction**. Net pay is gross minus flat deductions only.
5. The web `/biometric` screen is **mock data only** (`frontend/src/pages/modules/HR.jsx`). The Flutter app has **no staff punch screen**; leadership staff attendance is sample numbers.
6. The ERP has **no `school_id`**. Schools are separated by `branch_id`. A device serial must map to a `branch_id` in a new device table.
7. There are **no per-person staff/teacher logins** today, and no 'principal' role (use `director`). "Teacher sees own attendance" needs a person mapping first.
8. The server has no background-job framework (only `asyncio` loops), no IST handling in the ERP code (UTC everywhere), no real notification sending, and no indexes on attendance.
9. Proposed design: a root-level `/iclock/*` endpoint (outside `/api`), raw punches stored first with a unique key, then a processor writes daily attendance through a new internal writer with audit history.
10. Build in 6 small phases. Phases 0 to 3 can be fully tested with a simulator script and no real device. Several protocol details must be confirmed with a real device capture (see Part F).

---

## How to read this report

- "NOT FOUND" means I searched and it does not exist.
- Line numbers are from the current files (2026-11-25) and may drift. Names (collection, route, function) are the stable reference.
- Protocol facts marked **(OSS)** were verified from an open-source ADMS implementation (dewanlab/laravel-zkteco-adms-core), **not** from the vendor document. The official ZKTeco "Attendance PUSH Communication Protocol" PDF could not be downloaded. Items marked **(confirm)** must be checked against that PDF or a real device capture in Phase 0.
- Standing rule from the owner: frontend/UI work is mine; server/API work belongs to the owner's developer. This report is only a plan, so it does not conflict. Phase 1 onward needs a decision on who builds the server side (see Part F).

---

# PART A: What exists today

## A1. Staff and teacher master

| Item | Finding | Where |
|---|---|---|
| Staff list/create/update | `GET /api/staff`, `POST /api/staff`, `PUT /api/staff/{staff_id}`, `/api/staff-template`, `/api/staff/bulk` (CSV) | `backend/server.py` ~1183 to 1260 |
| Staff record fields | `id` (employee ID, default `STF-xxxxxxxx`), name, access_role, `working_hours` (free text, default "Full-time"), phone, email, joining_date, designation, department, date_of_birth, address, emergency_contact, blood_group, qualification, experience, reporting_manager, bank fields, **`biometric_id`**, exit_date, exit_reason, clearance_status, status, avatar, created, branch_id | `staff_record()` server.py:1188 (`biometric_id` ~1210) |
| Teacher list/create/update | `GET /api/teachers`, `POST /api/teachers`, `PUT /api/teachers/{id}`, `/api/teachers/bulk`, `/api/teacher-allocations`, `/api/teacher-substitutions` | server.py ~2221 to 2265 |
| Teacher record fields | `id` (`TCH-xxxxxxxx`), name, subject, phone, email, qualification, department, designation, joining_date, experience, emergency_contact, address, status, avatar, created. **No `biometric_id`. No `working_hours`.** | `teacher_record()` server.py:2226 |
| `biometric_id` use | Stored on staff only. Not used anywhere else. CSV bulk upload has no biometric column. | NOT FOUND (any logic using it) |
| Web forms | Staff add form has an optional "Biometric ID (optional)" input under "Optional future integrations"; the edit dialog labels it "Future biometric ID". Teacher form does not have it. | `frontend/src/pages/modules/StaffDirectoryV2.jsx` lines 32 and 52 |
| Employee code | The `id` field is the code (`STF-...` / `TCH-...`). No separate employee number. | server.py |

Gap in plain words: teachers need a `biometric_id` (device PIN) field, and both need a uniqueness check per branch.

## A2. Staff attendance (models, APIs, screens)

| Item | Finding | Where |
|---|---|---|
| Roles tracked | `ATTENDANCE_ROLES = {'student','teacher','staff'}` | server.py:1125 |
| Collection | `attendance_records`: one document per (branch, attendance_role, date, entity_id). Fields: `id` (`ATT-xxxxxxxxxx`), branch_id, attendance_role, attendance_date ("YYYY-MM-DD" string from the client), entity_id, entity_name, class_name, section, status (Present / Absent / Late / Leave), leave_request_id, correction_reason, created_by, created_at, updated_by, updated, `audit_history` (array) | `POST /api/attendance/mark` server.py:1414 |
| Punch time, hours worked, device, source | **NOT FOUND** | `attendance_records` |
| Overview, roster, records | `GET /api/attendance/overview` (~1336), `GET /api/attendance/roster` (1378), `POST /api/attendance/mark` (1414), `GET /api/attendance/records` (1504) | server.py |
| Active-person rule | Honours `joining_date` and `exit_date` | `attendance_person_is_active()` server.py:1135 |
| Working day / holiday rule | Working days from academic structure (default Mon to Sat). Holiday from collection `school_holidays` (**no code writes it: NOT FOUND**) or from `school_settings.settings.holidayDates` (text lines "date\|name") | `attendance_day_status()` server.py:1161 |
| Re-submission lock | A second submit for the same role + date returns 409 unless `allow_correction` is true (admin/director plus a reason). So a biometric processor cannot reuse this route; it needs its own internal writer. | `mark_attendance` server.py:1414 |
| Approved leave | Forces status "Leave" on mark | `mark_attendance` |
| "Half Day" status | Analytics counts it (~3915) but `/attendance/mark` cannot set it | server.py ~3915 |
| Staff absence alerts | NOT FOUND (only student absence queues a parent message, rule `attendance_absent`) | server.py:630 |
| Web screen (real) | Add / view / reports tabs; roles student, teacher, staff | `frontend/src/pages/modules/AttendanceManagementV2.jsx` |
| Web screen (mock) | `BiometricManagement`: route `/biometric` (App.js:170), static "Devices Online 6 / 6", "Sync Devices" button, 4 fake punches from `BIOMETRIC` in `mock2.js:108` | `frontend/src/pages/modules/HR.jsx` 84 to 115, `mock.js:160` |
| Flutter | Teacher attendance page is for marking **student** classes. **No "my attendance" or punch view: NOT FOUND.** Leadership staff attendance is sample data only (`AttendanceDivision.staffPresent / totalStaff / staffRate`, hard-coded "Updated 09:32 AM"). | `~/Desktop/Mobile-App/lib/teacher/attendance/teacher_attendance_page.dart`, `lib/leadership/core/models/leadership_models.dart` ~270 to 352, `lib/core/data/repositories/orison_repository.dart` ~281 and ~609 to 624, `lib/leadership/attendance/leadership_attendance_page.dart` ~496, `lib/leadership/home/leadership_dashboard_page.dart` ~504 |
| Flutter API contract | `school_api_contract.dart` lists `/api/mobile/teacher/*` and `/api/mobile/leadership/*` paths. The server has **no `/api/mobile` routes**. Only parent has a (dormant) live repository. | `lib/core/data/repositories/school_api_contract.dart`, `live_orison_repository.dart` |

## A3. Leave management

| Item | Finding | Where |
|---|---|---|
| Model | `Leave`: person_type (Staff / Teacher / Student), person_id, leave_type (free text), from_date, to_date, days, reason, status (Pending / Approved / Rejected / Cancelled), duration (Full Day / First Half / Second Half), audit_history | server.py:384 |
| Routes | `GET /api/leaves` (~2122), `/api/leaves/summary`, `POST /api/leaves` (2137), `PUT /api/leaves/{lid}/status` (2188), `/api/leaves/{lid}/cancel` | server.py |
| Approvers | admin, director, and the string 'principal' (only here) | `set_leave_status` server.py:2188 |
| Teacher self-apply | Code comment says "Teachers must apply through the Teacher login", but that route is **NOT FOUND** | server.py:2137 |
| Leave types list, balances, entitlements | **NOT FOUND** | |
| Web screen | `frontend/src/pages/LeaveManagement.jsx` | |

Reuse: an approved leave already overrides attendance to "Leave". The biometric processor should read the same `leaves` collection.

## A4. Payroll (absence and late deductions)

| Item | Finding | Where |
|---|---|---|
| Payroll center | `GET /api/hr/payroll-center`: lists teachers and staff (**without `branch_scope`**) and counts present/absent/late/leave from `attendance_records` | server.py:1280 |
| Salary structure | `POST /api/hr/salary-structures`: basic, hra, allowances, statutory_deductions, other_deductions, gross | server.py:1309 |
| Payroll run | `POST /api/hr/payroll/run`: net = gross minus flat deductions only | server.py:1321 |
| Absence / late / loss-of-pay deduction | **NOT FOUND** | |
| Collections | `salary_structures`, `payroll_records` | |
| Web screen | `frontend/src/pages/modules/HRPayrollLive.jsx` (real) | |

Good news: the payroll center already reads `attendance_records` counts. If the biometric processor writes the same collection and statuses, payroll sees biometric data with no change. Loss-of-pay math is new work.

## A5. Holidays, calendar, shifts, working hours

| Item | Finding | Where |
|---|---|---|
| Working days | From the academic structure, default Mon to Sat | `attendance_day_status()` server.py:1161 |
| Holidays | `school_holidays` collection (read only, no writer) and `school_settings.settings.holidayDates` text lines. Settings API: `GET/PUT /api/settings` (5293, 5300). | server.py |
| Shifts / shift timings | **NOT FOUND.** Staff `working_hours` is free text ("Full-time"). | `staff_record()` |
| Teacher timings | Only indirect: `TimetablePeriod` has day, start_time, end_time, teacher_id; helper `timetable_minutes()` (~2594). Could give a teacher's first period start. | server.py:423 |
| Settings key `timezone` | Plain string, not used for logic | server.py ~5304 |

## A6. Notifications to principal / director

| Item | Finding | Where |
|---|---|---|
| In-app feed | `GET /api/notifications` reads `db.events` per branch for every role; `add_event()` writes one | server.py:4465, 623 |
| Rules list | `NOTIFICATION_RULES` (attendance_absent, homework_assigned, fee_receipt, fee_due, exam_result, syllabus_delay, critical_escalation, approval_request). **No staff late/absent rule.** | server.py:630 |
| Broadcast / director approval | `/api/notifications/broadcast` (~4603, audience Parents / Teachers / Director; records status "Queued"), `/api/notifications/director-approval` | server.py |
| Actual sending (SMS, WhatsApp, push, email) in the school ERP | **NOT FOUND.** Everything is queued only. (Only `smtplib` in `platform_finance_more.py:293` for Orison's own platform emails.) | |

So alerts today can only be an `events` feed entry plus a "Queued" record. Real delivery depends on the planned notification service (DEVELOPER_ROADMAP Phase 3).

## A7. Roles and permissions

| Item | Finding | Where |
|---|---|---|
| Roles | admin, director, academic_coordinator, fee_manager, teacher, stock_manager, librarian (`ROLE_CONFIG`, server.py:~221). **No 'principal' role.** Principal = `director`. | |
| Login | `POST /api/auth/login` takes a role only, no password check. JWT holds role and branch_ids, **not a person id**. `StaffAccountReq` (server.py:266) is defined but unused. **No per-person staff/teacher login.** | server.py:652; HANDOFF_REVIEW.md blocker B1 |
| Enforcement | `ROLE_ENDPOINT_GRANTS` (583) and `require_roles` (608). 'teacher' is granted `/api/attendance` and `/api/leaves`, so any teacher token can call `/attendance/mark` for staff/teacher roles (a permission concern to tighten). | server.py |
| Branch boundary | `enforce_branch_boundary` middleware (7453) applies **only to `/api/` paths** | server.py:7453 |
| Web role access | `frontend/src/roleAccess.js`: admin '*'; director only attendance/reports/leave pages; teacher attendance add/view; **no non-admin role has `/biometric`** | |
| Flutter roles | `enum AppUserRole { parent, teacher, director }` (`lib/shared/auth/models/app_session.dart:3`). Roles come from OTP login. The server side of teacher and director login is **NOT FOUND**. | docs/SINGLE_APP_ROLE_CONTRACT.md |
| Plan gating | `FEATURE_CATALOG` has `('biometric', 'Biometric attendance', 'premium', True)` at `backend/platform_admin.py:119`. The 4th value ("built?") is wrongly `True`. The school server has **no `require_feature`**, so plan gating is not enforced. | |

## A8. Multi-school separation and mapping a device serial

| Item | Finding | Where |
|---|---|---|
| `school_id` in the ERP | **NOT FOUND** (0 matches in `server.py`) | |
| How data is separated | By `branch_id`: `branch_scope()` (3203), `get_role_branch_ids` (~3214), `BRANCH_VIEW_ROLES = {'admin','director'}` (3201), `X-Branch-Id` header, default `BR-MAIN`. Model `SchoolBranch` (471). | server.py |
| Planned direction | DEVELOPER_ROADMAP.md: "Today the code is built for one school... Making it multi-school is step 0." Recommends one MongoDB database per school (`orison_<code>`) chosen from the login token (Phase 0). Phase 5 mentions biometric device webhooks per school. | DEVELOPER_ROADMAP.md |
| Platform layer | Own DB (`PLATFORM_DB_NAME`) with `pdb.schools`; env `PLATFORM_SCHOOL_CODE` names the school a server instance serves | `backend/platform_admin.py` ~1138, 1187 |
| Device to school mapping | **NOT FOUND** (no device table). | |

Mapping plan: a device announces only its serial number (SN). It cannot carry a school code in a URL it was told to use. So the server must look up `SN -> branch_id` in a `biometric_devices` table. Today (one school server) the table lives in the ERP DB. When schools move to one DB each, either (a) each school server hosts its own `/iclock` and the device is pointed at that school's host, or (b) a central registry in the platform DB maps `SN -> school` and forwards. Recommended: (a) now, (b) when Phase 0 multi-school lands.

## A9. Tech stack facts

| Topic | Finding | Where |
|---|---|---|
| Language / framework | Python (venv is 3.9; README says 3.11+), FastAPI 0.110.1, uvicorn 0.25.0. One 7.5k-line `server.py` plus platform_*.py files. | `backend/`, README.md:27 |
| Database | MongoDB via Motor 3.3.1 / pymongo 4.6.3 | `backend/requirements.txt` |
| ORM / migrations | **NOT FOUND.** Schema-less; collections created lazily (docs/DATABASE.md, outdated). Pydantic models only validate input. | |
| Indexes | `ensure_indexes()` (server.py:5187) makes ~13 indexes, mostly parent-related plus `transport_trips`. **None on `attendance_records`, `staff`, `teachers`, `leaves`.** | |
| Background jobs | Plain `asyncio.create_task` loops started in `startup()` (server.py:5204): `platform_extras.digest_loop` (900 s) and `platform_finance_more.reminder_loop` (600 s). **No Celery, APScheduler, Redis or queue.** Several uvicorn workers would duplicate these loops. | |
| Caching | NOT FOUND | |
| Hosting / proxy / HTTPS | **NOT FOUND in repo** (no Dockerfile, nginx, supervisor, CI). docs/DEPLOYMENT.md has only an example nginx snippet proxying `/api/` to port 8001. | docs/DEPLOYMENT.md |
| Logging / audit | `logging.basicConfig(level=INFO)` (server.py:64). Record-level `audit_history` arrays on attendance and leave. Platform audit via `audit()` in `platform_admin.py:283`. No central ERP audit log for device events. | |
| Time zones | ERP uses `datetime.utcnow()` (171 places in `server.py`), no IST handling. IST helpers (`IST = 5h30m` line 218, `ist_date` 221, `ist_range_to_utc` 229, `today_ist` 1703) exist **only** in `platform_admin.py` (and platform_extras). `attendance_date` is a client string. | |
| Error handling | Global handler returns JSON 500 (`unhandled_error`, server.py:7519). A device endpoint must not use it (devices expect plain text). | |
| Middleware | `enforce_branch_boundary` (7453), `usage_tracking` (7506) | |
| Static files | Public `app.mount('/uploads')` | |
| Closest pattern to reuse | `POST /api/transport/tracker/webhook` (server.py:7409): `X-Tracker-Key` header vs env `TRANSPORT_TRACKER_KEY` using `hmac.compare_digest`, 503 if unset, device lookup, older-timestamp 409, upsert of latest position | |
| Tests | `backend/tests/` run against a live DB (use a separate `DB_NAME`); `pytest.ini` uses `-n 2 --dist loadscope` | |

---

# PART B: Gaps (what is missing for biometric)

| # | Gap | Evidence |
|---|---|---|
| B1 | No device endpoint or `/iclock` route | NOT FOUND |
| B2 | No device registry (serial, branch, name, location, status, last seen) | NOT FOUND |
| B3 | No raw punch storage | NOT FOUND |
| B4 | Teacher has no `biometric_id`; staff has it but nothing reads it; no uniqueness rule | A1 |
| B5 | `attendance_records` has no punch in/out, hours, late minutes, source | A2 |
| B6 | No shifts or rules (grace, half-day, min hours) | A5 |
| B7 | No writer that can update attendance without the 409 group lock | A2 |
| B8 | No loss-of-pay in payroll | A4 |
| B9 | No staff late/absent alert; no "device offline" alert; no real delivery channel | A6 |
| B10 | No person login, so a teacher cannot see "my attendance" | A7 |
| B11 | No `school_holidays` writer; holidays only via text setting | A2, A5 |
| B12 | ERP has no IST handling | A9 |
| B13 | No background scheduler for "not punched by 9:30" or "device offline" checks | A9 |
| B14 | No indexes on attendance or staff collections | A9 |
| B15 | Web `/biometric` screen is mock; Flutter has no staff punch view; no role except admin can open `/biometric` | A2, A7 |
| B16 | Plan flag `biometric` says built (True) but is not; no feature gating on the school server | A7 |
| B17 | No multi-school tenant concept; only `branch_id` | A8 |

---

# PART C: Proposed design

Principle: reuse what exists (staff/teacher masters, `attendance_records`, `leaves`, holidays, `events`, payroll counts). Add only what is missing: devices, raw punches, shift rules, a processor.

## C1. The ADMS / iclock endpoint

All wire facts below are **(OSS)** unless marked. Confirm against a real device in Phase 0.

**Where it lives:** root-level routes `/iclock/...` on the FastAPI app, **not** under `/api`. Reasons: devices have a fixed path; `enforce_branch_boundary` only guards `/api/`, so the device routes need their own auth; and the global JSON 500 handler must not answer devices.

| Request | Purpose | Reply |
|---|---|---|
| `GET /iclock/cdata?SN=<serial>&options=all&pushver=...&language=...` | Handshake / "get options" | Plain-text options (below) |
| `POST /iclock/cdata?SN=<serial>&table=ATTLOG&Stamp=<n>` | Upload punches | `OK: <count>\n` |
| `POST /iclock/cdata?SN=...&table=OPERLOG` | Device operation log (users, enrolment) | `OK\n` |
| `POST /iclock/cdata?SN=...&table=USERINFO` | User records (OSS) | `OK: <count>\n` |
| `GET /iclock/getrequest?SN=<serial>` | Heartbeat: "any commands for me?" | `OK\n` when none, else `C:<id>:<command>\n` |
| `POST /iclock/devicecmd?SN=<serial>` | Device reports command result | `OK\n` |
| Unknown tables | | `OK\n` |

**Handshake reply (OSS)** is plain text, newline separated:
`GET OPTION FROM: <SN>`, `Stamp=`, `OpStamp=`, `PhotoStamp=`, `ErrorDelay=60`, `Delay=30`, `TransTimes=00:00;14:05`, `TransInterval=1`, `TransFlag=1111111111`, `Realtime=1`, `Encrypt=0`, `TimeZone=<hour offset number>`.
Plan: send `Realtime=1` (push each punch at once), `TransInterval=1`, `Encrypt=0`, `TimeZone=5.5` or the device's expected form **(confirm: the OSS code uses a numeric hour offset; whether 5.5 or 330 is accepted must be tested)**.

**ATTLOG body (OSS):** one punch per line, tab separated: `PIN \t Time \t Status \t VerifyMode \t WorkCode \t Reserved...`. Lines end with `\r\n`, `\r` or `\n`. Skip lines with fewer than 2 fields, empty or "0" PIN, empty time, or numeric status 200 or more. Reply `OK: <newly inserted count>\n`. An empty or all-duplicate batch replies `OK: 0\n`.

**Rules for the endpoint**

- **HTTP-only devices.** Many eSSL devices cannot do HTTPS. Plan: a dedicated plain-HTTP listener only for `/iclock/*` (own hostname such as `iclock.<domain>` and a port the device accepts), with no cookies, no login, nothing else exposed on it. The web app and APIs stay HTTPS-only. Put it behind the reverse proxy with: path allow-list (`/iclock/` only), body size limit (for example 1 MB), rate limit per IP and per serial, and no other routes. Accept that punches travel unencrypted; they contain only a PIN, a time and a status code, no biometric templates. **(confirm: HTTPS support per device model/firmware.)**
- **Raw first, process later.** Insert every parsed line into `biometric_punches_raw` and reply `OK`. Never block the reply on processing. A separate processor builds daily attendance.
- **No duplicates.** Unique index on `(device_sn, pin, punch_time)`. Insert with "ignore duplicate" so a retry is harmless. The reply count is the number newly inserted.
- **Offline backlog and Stamp.** A device keeps punches it could not send and re-sends them in later batches (often hours late). Accept any past `punch_time`. Per device, store the highest `Stamp` seen and the last upload time. Do **not** reject old punches. Processor must re-run for any date a late punch lands on. **(confirm: how the device uses `Stamp` in the handshake reply. In the OSS code Stamp is just the server's latest log id and is not read from the device.)**
- **Clock drift and time zone.** Treat the device time string as IST wall-clock (all schools in India). Store `punch_time` as the device's local time **and** a UTC `punch_time_utc` computed with +5:30. Record `received_at` (server time). Flag a device whose `received_at` minus `punch_time` is larger than a threshold (for example 10 min) on a punch that is not backlog; show "clock drift" on the device screen. Optionally correct the device clock with a `SET TIME`-style command later **(confirm command text)**.
- **IN / OUT / unknown.** Store the device's raw `status` and `verify_mode`. Typical values: 0 = check-in, 1 = check-out, others for break/overtime, but many sites leave this wrong **(confirm exact codes)**. Do not trust it. The rules engine (C4) uses first and last punch of the day, and treats status only as a hint.
- **Reply format.** Plain text `OK`, status 200, `Content-Type: text/plain`. Never JSON. Unknown or non-whitelisted serials: answer a plain, boring reply (for example `OK` with no options, or 403 plain text) and log the attempt; do not store punches.
- **Errors.** Catch all exceptions inside the device routes and return plain text, so the global JSON 500 handler is never used.

## C2. Device registration admin screen

Table `biometric_devices` (see Part D). Screen "Devices":

| Column | Notes |
|---|---|
| Serial number | unique, the device's SN, entered by admin |
| Name | for example "Main Gate Face Unit" |
| Branch | maps to `branch_id` (this is the school mapping) |
| Location | text |
| Status | Active / Disabled / Pending (seen but not registered) |
| Last seen | time of last request from the device |
| Online | green if last seen within 3 times the heartbeat (for example 5 minutes), else red |
| Clock drift, last punch time, punches today | health info |
| Actions | Add, edit, enable/disable, rotate token, "show setup values" (server address, port) |

An "unknown device" list shows serials that called the server but are not registered, so admin can approve them with one click (this helps first-day setup). Admin or director only.

## C3. Device user ID (PIN) to staff mapping and enrolment

- The device identifies a person by **PIN** (a number, usually up to 9 digits). Face/finger templates stay on the device. The server never stores templates.
- Mapping: add `biometric_id` to teachers (new) and keep it on staff. Rule: unique per branch across teachers and staff together. Use a numeric PIN equal to a short employee number (admin assigns, or the system suggests the next free number).
- **Enrolment flow (no PC at school):** (1) admin creates the staff/teacher in ERP and gets a PIN; (2) at the device, a device admin enrols that PIN with face/finger (on-device menu); (3) the first punches arrive and map automatically. Optional later: send a "create user" command through `getrequest` so names appear on the device **(confirm exact command text)**.
- **Unmapped punches:** a punch whose PIN matches nobody is kept in `biometric_punches_raw` with `person_type = null` and shown in an "Unmapped punches" list (PIN, device, count, first/last time). Admin links the PIN to a person, and the processor re-runs, so no data is lost.
- The `OPERLOG` / `USERINFO` uploads can be used to show "PINs enrolled on the device but not mapped in ERP" **(confirm payload)**.

## C4. Rules engine: raw punches to daily attendance

Configurable per branch (and per shift). Defaults shown.

| Setting | Default | Meaning |
|---|---|---|
| Shift start / end | 08:30 / 16:30 | A shift record; staff or teacher gets a shift (default branch shift) |
| Grace minutes | 10 | Arrival up to start + grace is on time |
| Late after | start + grace | Status "Late" |
| Early leave before | end minus 15 min | Flag "early leave" |
| Half-day if hours worked | below 4 h | Status "Half Day" |
| Absent if | no punch at all | Status "Absent" |
| Minimum gap between punches | 2 min | Ignore repeats (double taps) |
| Weekly off / working days | from `attendance_day_status()` | Reuse existing |
| Holiday | from `school_holidays` / `holidayDates` | No absence on holiday; punches still recorded |
| Leave override | approved `leaves` row | Status "Leave" (half-day leave: see below) |

Algorithm per person per date:
1. Collect that person's punches for the date (IST date), drop repeats inside the minimum gap.
2. First punch = IN, last punch = OUT (if only one punch, OUT is missing).
3. Hours = OUT minus IN.
4. If holiday or weekly off: status "Holiday"/"Off", keep punches, no absence.
5. Else if approved leave covers the date: status "Leave" (a half-day leave plus one punch = "Present" with note).
6. Else if no punch: "Absent" (written only after the day closes, see below).
7. Else compute Late / Half Day / Early leave / Present using the table.
8. **Missed punch:** one punch only. Mark "Missed punch" flag and status provisional "Present". The office can fix it by manual correction.
9. **Manual correction:** admin/director sets the final status with a mandatory reason. Keep the original computed value and append to `audit_history` (who, when, old, new, reason). A corrected record is **locked**: re-processing never overwrites it.
10. The processor writes `attendance_records` through a new internal function (not the 409-locked route), with `source = 'biometric'`, and adds new fields: `first_in`, `last_out`, `hours`, `late_minutes`, `flags`, `source`. Old screens still work because `status` keeps the same values (Present / Absent / Late / Leave) and "Half Day" is added (analytics already counts it, A2).

When it runs: (a) after each upload batch for the dates in that batch (cheap, keeps today live), and (b) a nightly job that closes yesterday (writes Absent for people with no punch, re-checks late backlogs). A re-run is safe because the result for a date is recomputed from raw punches.

## C5. Link to leave and payroll

- **Leave:** processor reads approved `leaves` for the date. Leave wins over absence. Leave on a day with punches: keep punches, show both. Optional rule: if a person is on approved leave and punches, flag "punch during leave".
- **Payroll:** `GET /api/hr/payroll-center` already counts present/absent/late/leave from `attendance_records`, so biometric data appears with no change. New (later phase): loss-of-pay = (absent days + half days x 0.5 + optional late-count rule) x per-day salary, added to `POST /api/hr/payroll/run`, shown with a clear breakdown and **an admin switch to turn it off per school**. Also fix the payroll center's missing `branch_scope` (A4) when touching it.

## C6. Reports for principal / director (web and Flutter)

| Audience | Web | Flutter |
|---|---|---|
| Teacher / staff | "My attendance": month calendar, in/out times, late days | Teacher app: new "My attendance" page (needs person login, see C9/F) |
| Director / principal | Today board (present / late / absent / not yet), monthly report per person, late list, export CSV; all staff in a school | Replace the sample numbers in leadership attendance with live data |
| Director with several schools | Same, with a school picker (uses `BRANCH_VIEW_ROLES` / branches) | Same |
| Admin | All of the above plus Devices, Unmapped punches, Rules, Corrections | Not needed |

Reuse: `AttendanceManagementV2.jsx` reports tab and the existing staff/teacher roles; replace the mock `/biometric` page and add it to `roleAccess.js` for admin and director only.

## C7. Alerts

| Alert | Trigger | Delivery |
|---|---|---|
| Teacher has not punched by T (for example 09:15) | Scheduled check on working days, only for staff without a punch, leave or holiday | `add_event()` to the director feed + a "Queued" notification record (real push/WhatsApp when the notification service exists) |
| Device offline | `last_seen` older than N minutes (for example 15) during school hours, once per outage | Same channels, to admin and director |
| Device back online | Recovery | Same, single message |
| Clock drift | Drift above threshold | Device screen badge |

Needs the scheduler (B13). First version: one more `asyncio` loop like the existing ones; run it on **one** worker only (existing loops already have the duplicate-worker problem, A9).

## C8. Security

| Control | Plan |
|---|---|
| Serial whitelist | Only registered, Active serials accepted; unknown serials logged in "Unknown devices" and ignored |
| Per-device token | Devices cannot send custom headers. Put a long random token in the **server path or query** configured on the device, for example `/iclock/<token>/cdata`... **(confirm: some firmware rewrites the path; if so, rely on serial whitelist + IP + rate limit)** |
| Rate limits | Per IP and per serial at the proxy and in the app |
| Validation | Max body size, max lines per batch, strict time parsing, reject years outside a sane window, PIN max length |
| Logging | Log every device request (serial, IP, table, line count, result) in `biometric_device_logs` with a short retention (for example 30 days); never log full bodies for OPERLOG |
| IP info | Save the last IP per device; alert when it changes |
| Privacy | Store only: PIN, punch time, status, verify mode. **Never store face or fingerprint templates or photos.** If the device sends templates in OPERLOG/USERINFO tables, discard them at parse time. Tell schools this in the privacy notice. Staff consent per school policy (Part F). |
| Abuse | Disabled device returns plain "OK" and stores nothing |
| Admin screens | Behind the existing role checks; plus `require_feature('biometric')` once plan gating exists (B16) |
| Replay / forgery | Plain HTTP means a serial can be spoofed. The unique key stops duplicates; whitelist + IP check + drift check reduce risk. Move to HTTPS where the model supports it |

## C9. Teacher "sees own" data

Today there is no person login (A7, HANDOFF_REVIEW B1). Options: (1) wait for Phase 1 per-person accounts; (2) in the Flutter app, the teacher OTP login (server side NOT FOUND) maps the phone number to a `teachers` row. Recommended: depend on per-person login and add `person_id` to the JWT; the "my attendance" API reads that id only.

---

# PART D: Database, APIs, screens

## D1. New tables (collections)

**`biometric_devices`**

| Column | Type | Notes |
|---|---|---|
| id | string | `BDV-xxxxxxxx` |
| serial_no | string | unique index |
| branch_id | string | the school mapping |
| name, location | string | |
| status | string | Active / Disabled / Pending |
| model, firmware, push_version | string | from handshake |
| token_hash | string | per-device secret (hash only) |
| stamp | string/int | last Stamp seen |
| last_seen, last_punch_at | datetime (UTC) | |
| last_ip | string | |
| clock_drift_seconds | int | |
| created, updated, created_by | | |

Indexes: unique `serial_no`; `branch_id`.

**`biometric_punches_raw`**

| Column | Type | Notes |
|---|---|---|
| id | string | |
| device_sn | string | |
| branch_id | string | copied from the device at receipt |
| pin | string | |
| punch_time | datetime (IST wall-clock, naive) | as the device sent it |
| punch_time_utc | datetime | punch_time minus 5:30 |
| status_code | int | raw |
| verify_mode | int | raw |
| work_code | string | raw |
| received_at | datetime (UTC) | |
| person_type, person_id | string/null | filled by the processor (null = unmapped) |
| processed | bool | |

Indexes: **unique `(device_sn, pin, punch_time)`**; `(branch_id, pin, punch_time)`; `(processed, received_at)`.

**`biometric_shifts`**: id, branch_id, name, start, end, grace_minutes, half_day_hours, early_leave_minutes, min_gap_minutes, weekly_off (list), is_default. Index `branch_id`.

**`biometric_assignments`** (optional; simpler: add `shift_id` to staff and teacher records).

**`attendance_records`** (existing): add optional fields `first_in`, `last_out`, `hours`, `late_minutes`, `flags` (list), `source` ('manual' / 'biometric'), `locked` (bool, true after manual correction). Add indexes: unique `(branch_id, attendance_role, attendance_date, entity_id)`; `(branch_id, attendance_date)`.

**`teachers` / `staff`** (existing): add `biometric_id` to teachers, `shift_id` to both. Unique (sparse) index `(branch_id, biometric_id)`.

**`biometric_device_logs`**: id, device_sn, ip, table, lines, result, at. TTL index of 30 days.

**`biometric_settings`** or keys in `school_settings`: alert times, offline minutes, loss-of-pay switch.

## D2. New APIs

| Method | Path | Caller | Notes |
|---|---|---|---|
| GET | `/iclock/cdata` | Device | Handshake, plain text |
| POST | `/iclock/cdata` | Device | `table=ATTLOG/OPERLOG/USERINFO` |
| GET | `/iclock/getrequest` | Device | Heartbeat and commands |
| POST | `/iclock/devicecmd` | Device | Command result |
| GET/POST | `/api/biometric/devices` | Web admin | List / register |
| PUT/DELETE | `/api/biometric/devices/{id}` | Web admin | Edit, disable, rotate token |
| GET | `/api/biometric/devices/unknown` | Web admin | Unregistered serials seen |
| GET | `/api/biometric/punches` | Web admin | Raw punches, filters |
| GET | `/api/biometric/unmapped` | Web admin | PINs with no person |
| POST | `/api/biometric/unmapped/link` | Web admin | Link PIN to person, re-process |
| GET/PUT | `/api/biometric/shifts` | Web admin | Rules |
| POST | `/api/biometric/process` | Web admin | Re-process a date range |
| PUT | `/api/biometric/attendance/{id}/correct` | Web admin/director | Manual correction with reason, audit |
| GET | `/api/biometric/today` | Web director/admin | Today board |
| GET | `/api/biometric/report` | Web director/admin | Monthly per person, CSV |
| GET | `/api/biometric/me` | Web/Flutter teacher | Own attendance (needs person id) |
| GET | `/api/mobile/leadership/staff-attendance` | Flutter | Already named in `school_api_contract.dart` pattern; confirm exact name |
| GET | `/api/mobile/teacher/my-attendance` | Flutter | New |

## D3. Screens

| Screen | Platform | Replaces / extends |
|---|---|---|
| Devices (list, add, health, unknown devices) | Web | Replaces mock `BiometricManagement` (`HR.jsx` 84 to 115) |
| Unmapped punches | Web | New tab |
| Rules / shifts | Web | New tab |
| Today board + monthly report | Web | New, or extend `AttendanceManagementV2.jsx` reports tab |
| Manual correction dialog | Web | New |
| Biometric ID field on teacher form | Web | Extend teacher form (staff already has it) |
| "My attendance" | Web (teacher role) and Flutter teacher app | New |
| Leadership staff attendance (live) | Flutter | Replace sample data in `leadership_attendance_page.dart` |
| Device-offline / not-punched alerts | Web + Flutter notifications | Use existing notifications screens |

---

# PART E: Phased build plan

Each phase is small and testable. Server work needs the developer decision in Part F.

| Phase | Goal | Likely files | How to test | Real device needed? |
|---|---|---|---|---|
| **0** Prep | Capture real protocol facts; confirm open questions; add `biometric_id` to teachers in the plan; fix plan flag. Optional: buy one device. | docs only; `backend/platform_admin.py:119` (flag) | Read vendor PDF; capture one device's requests (or use a free ADMS test server) | Helpful, not required to start Phase 1 |
| **1** Receive and store | `/iclock/*` routes, device table, raw punches, unique index, plain-text replies, whitelist, logs, indexes | `backend/server.py` (or new `backend/biometric.py` included like `platform_*.py`), `ensure_indexes()` | Simulator script (below) + pytest on a separate DB | No |
| **2** Admin screens | Devices screen, unknown devices, unmapped punches, PIN field on teacher form, replace mock page, `roleAccess.js` entry | `frontend/src/pages/modules/HR.jsx`, `StaffDirectoryV2.jsx`, `roleAccess.js`, `App.js`, `mock.js` | Browser test with simulator-fed data | No |
| **3** Rules and daily attendance | Shifts, processor, internal writer with audit, nightly close, manual correction, holidays/leave override | `server.py`, `attendance_records` fields | Unit tests with crafted punch sets; simulator days | No |
| **4** Reports and alerts | Today board, monthly report, CSV, "not punched by T" and "device offline" alerts via `events`, teacher "My attendance" web + Flutter, live leadership page | `AttendanceManagementV2.jsx`, `leadership_attendance_page.dart`, teacher app page, scheduler loop | Simulator + UI check; alert timing with fake clock | No |
| **5** Payroll link | Loss-of-pay, switchable, shown in `HRPayrollLive.jsx`; fix payroll `branch_scope` | `server.py` payroll routes, `HRPayrollLive.jsx` | Payroll unit tests with known attendance | No |
| **6** Go live | First school, one device, monitor a week; then roll out | ops | Checklist below | Yes |

## Simulator script (test without a device)

A small Python script (kept in `backend/tests/`) that behaves like a device and calls the real endpoints:

1. **Handshake:** `GET /iclock/cdata?SN=TEST001&options=all`, check the plain-text options.
2. **Normal batch:** POST 5 ATTLOG lines (tab separated, `\r\n`), expect `OK: 5`.
3. **Duplicates:** send the same batch again, expect `OK: 0` and no new rows.
4. **Offline backlog:** send punches dated 3 days ago in one batch, then a later batch of today, check both stored and the old dates re-processed.
5. **Wrong serial:** `SN=UNKNOWN`, expect plain-text reply, nothing stored, and the serial in "Unknown devices".
6. **Disabled device:** nothing stored.
7. **Bad payloads:** empty body, garbage line, PIN `0`, missing time, status >= 200, impossible date, huge body, wrong table name. Expect plain `OK` or a plain error, never JSON, never a 500.
8. **Heartbeat:** `GET /iclock/getrequest?SN=TEST001`, expect `OK`; check `last_seen` moved.
9. **Time zone:** punch at 08:55 IST lands on the correct IST date, including punches around midnight.
10. **Rules:** crafted days: on time, late, one punch, half day, absent, holiday, approved leave, manual correction then re-process (stays locked).
11. **Load:** 1,000 devices x 1 batch each, to check indexes.

## First-real-device-day checklist

- [ ] Device registered in the ERP with its serial (from the device's About/Device Info menu) and the right school.
- [ ] Server address is reachable from the school network on the chosen **HTTP** port (test from a phone on the school's Wi-Fi). Firewall/router allows outbound traffic to that port.
- [ ] On the device: COMM / Network set (DHCP or fixed IP, DNS); **Cloud Server Setting / ADMS** enabled; server address (domain or IP) and port entered; proxy off.
- [ ] The device shows the "connected" icon; ERP shows "online" and a fresh "last seen".
- [ ] Device date, time and time zone set to IST.
- [ ] Capture the first handshake and first punch from the logs; compare with the plan (status codes, field order, time format, Stamp use).
- [ ] Enrol 2 test people on the device; check their PINs match the ERP.
- [ ] Do 5 test punches (including one IN and one OUT); check they appear in raw punches, then in "Today".
- [ ] Unplug the network, punch twice, reconnect; check backlog arrives, no duplicates.
- [ ] Check an unmapped PIN appears in the Unmapped list.
- [ ] Brief the staff (how to punch, face and finger tips); share the privacy note.

---

# PART F: Risks and open questions (with recommended answers)

| # | Risk / question | Recommended answer |
|---|---|---|
| 1 | **Who builds the server side?** Standing rule: the owner's developer does server/API work. Phases 1, 3, 5 are server-heavy. | Hand Part C/D to the developer, or the owner explicitly lifts the rule for this feature. UI phases (2, 4) can follow the agreed API names. |
| 2 | The vendor protocol PDF was not read. Some codes are unverified. | Do Phase 0: get the PDF from eSSL/ZKTeco support, and capture one device. Until then treat status/verify codes, `TimeZone=` format, command texts and Stamp behaviour as assumptions. |
| 3 | HTTP-only devices send punches unencrypted. | Accept for PIN + time only; isolate the plain-HTTP listener; whitelist serials; no templates stored; prefer HTTPS where the model supports it. |
| 4 | Spoofed serials. | Whitelist + last-IP check + rate limit + drift check; token in path if the firmware allows. |
| 5 | The ERP has no tenant (`school_id`) and is built for one school. | Use `branch_id` mapping now. When the DB-per-school work (Phase 0 of DEVELOPER_ROADMAP) lands, point each school's devices at that school's host. Do not build a cross-school router yet. |
| 6 | No per-person staff/teacher login. | Put per-person accounts (HANDOFF_REVIEW B1) before the "My attendance" screens; until then, ship admin/director reports only. |
| 7 | Time zone: ERP is UTC-only. | Use IST helpers (copy the approach from `platform_admin.py`), store both IST wall-clock and UTC for punches, and key daily attendance by IST date. |
| 8 | Background jobs: only plain `asyncio` loops; multiple workers duplicate them. | Run one worker for the scheduler, or add a simple DB lock ("lease") for the alert loop. Move to a real scheduler with the Phase 3 notification service. |
| 9 | Alerts cannot actually be delivered (queue only). | First version: in-app `events` feed. Real delivery later with the notification service. State this clearly to buyers. |
| 10 | Existing attendance 409 lock blocks automated writes. | Add a separate internal writer; do not loosen the manual route. |
| 11 | 'teacher' token can currently mark staff/teacher attendance. | Restrict `ROLE_ENDPOINT_GRANTS` so teachers only mark student attendance. |
| 12 | Wrong IN/OUT on devices. | Ignore the code; use first/last punch; show raw punches on request. |
| 13 | Double punches, shared PINs, buddy punching. | Minimum-gap rule; unique PIN per person; face + finger devices reduce buddy punching; report "same PIN, two devices within minutes". |
| 14 | Late backlog changes past days (after payroll is run). | Lock a month once payroll runs; later punches create a "needs review" flag, not silent changes. |
| 15 | Privacy and consent (Indian DPDP Act). Biometric data is sensitive. | Store no templates on the server; keep templates on the device; get written staff consent; set raw-punch retention (for example 2 years); document it. |
| 16 | Leave model is thin (no types/balances). | Do not expand it in this project; just read approved leave. |
| 17 | Payroll loss-of-pay rules differ per school. | Make it a switch with a simple formula first; no automatic cut without admin review. |
| 18 | Holidays only via text setting; `school_holidays` has no writer. | Add a small holiday editor in Phase 3 (or parse the existing text); both sources read by one helper. |
| 19 | Plan gating not enforced; flag says built. | Set the flag to False now; add `require_feature('biometric')` on all biometric routes when gating exists. |
| 20 | Existing mock `/biometric` screen and sales material already promise this feature. | Keep the mock hidden or labelled "Preview" until Phase 2 replaces it. |
| 21 | Device count and traffic. | Realtime mode means about one small request per punch plus heartbeat every ~30 s. Small per school; verify with the load test. Keep device logs on a TTL. |
| 22 | Which device model(s) to standardise on (face + finger, ADMS/push support, HTTPS support, price)? | Pick one eSSL model, buy one, run Phase 0 on it before ordering in bulk. |

## Decisions I need from you before Phase 1

1. ~~Who builds the server side?~~ **Decided 2026-11-25: the owner's developer builds all server work (Phases 1, 3, 5 and the server half of 4). Claude builds only the web and Flutter screens (Phases 2 and 4), on sample data shaped like the Part D APIs, until the developer's endpoints exist.**
2. Should teachers and staff share one PIN number range per school (recommended: yes)?
3. Default shift times and grace minutes (I proposed 08:30 to 16:30, grace 10 minutes).
4. Should "not punched by" alerts go only to the director in the app for now (recommended: yes)?
5. Can you get the vendor PUSH protocol PDF, or one sample device, for Phase 0?
