// Sample data for the Biometric Attendance screens (teachers and staff only).
// Each list is shaped like the API planned in docs/biometric-attendance-report.md (Part D),
// so the developer can swap these for real calls without changing the screens:
//   SAMPLE_DEVICES        -> GET /api/biometric/devices
//   SAMPLE_UNKNOWN        -> GET /api/biometric/devices/unknown
//   SAMPLE_UNMAPPED       -> GET /api/biometric/unmapped
//   SAMPLE_PUNCHES        -> GET /api/biometric/punches
//   SAMPLE_TODAY          -> GET /api/biometric/today
//   SAMPLE_SHIFTS         -> GET /api/biometric/shifts
// Times: device time is IST wall-clock ("YYYY-MM-DD HH:mm:ss"); last_seen_minutes is a
// convenience for the sample only (the API returns last_seen as a timestamp).

export const SAMPLE_DEVICES = [
  { id: 'BDV-0001', serial_no: 'CJDE223460012', name: 'Main Gate Face Unit', location: 'Main entrance', branch_id: 'BR-MAIN', status: 'Active', model: 'eSSL uFace 202', firmware: 'Ver 8.0.4.2', last_seen_minutes: 1, last_punch_at: '2026-11-25 09:12:41', punches_today: 58, clock_drift_seconds: 4, last_ip: '49.205.x.x' },
  { id: 'BDV-0002', serial_no: 'CJDE223460019', name: 'Staff Room Fingerprint', location: 'Staff room, 1st floor', branch_id: 'BR-MAIN', status: 'Active', model: 'eSSL X990', firmware: 'Ver 6.60', last_seen_minutes: 3, last_punch_at: '2026-11-25 09:08:02', punches_today: 21, clock_drift_seconds: 95, last_ip: '49.205.x.x' },
  { id: 'BDV-0003', serial_no: 'CJDE223460027', name: 'Admin Block Face Unit', location: 'Admin block reception', branch_id: 'BR-MAIN', status: 'Active', model: 'eSSL uFace 202', firmware: 'Ver 8.0.4.2', last_seen_minutes: 47, last_punch_at: '2026-11-25 08:21:15', punches_today: 6, clock_drift_seconds: 2, last_ip: '103.42.x.x' },
  { id: 'BDV-0004', serial_no: 'CJDE223460031', name: 'Hostel Gate (spare)', location: 'Store room', branch_id: 'BR-MAIN', status: 'Disabled', model: 'eSSL X990', firmware: 'Ver 6.60', last_seen_minutes: 4320, last_punch_at: '2026-11-22 17:40:10', punches_today: 0, clock_drift_seconds: 0, last_ip: '' },
];

export const SAMPLE_UNKNOWN = [
  { serial_no: 'CJDE223460044', first_seen: '2026-11-25 08:02:11', last_seen_minutes: 2, requests: 34, last_ip: '49.205.x.x', model: 'eSSL uFace 202' },
];

export const SAMPLE_UNMAPPED = [
  { pin: '1047', device_sn: 'CJDE223460012', device_name: 'Main Gate Face Unit', punches: 4, first_punch: '2026-11-24 08:31:02', last_punch: '2026-11-25 08:29:47' },
  { pin: '2210', device_sn: 'CJDE223460019', device_name: 'Staff Room Fingerprint', punches: 1, first_punch: '2026-11-25 08:55:10', last_punch: '2026-11-25 08:55:10' },
];

// People who can be linked to a PIN (teachers and staff without a biometric ID yet).
export const SAMPLE_LINKABLE_PEOPLE = [
  { person_type: 'teacher', person_id: 'TCH-1042', name: 'Kavya Menon', designation: 'Biology Teacher' },
  { person_type: 'staff', person_id: 'STF-2155', name: 'Suresh Babu', designation: 'Driver' },
  { person_type: 'staff', person_id: 'STF-2160', name: 'Fathima Begum', designation: 'Office Assistant' },
];

// status_code is the raw device value (commonly 0 = check-in, 1 = check-out; to confirm with a real device).
export const SAMPLE_PUNCHES = [
  { id: 'P1', pin: '1001', person_name: 'Ananya Rao', person_type: 'teacher', device_name: 'Main Gate Face Unit', punch_time: '2026-11-25 08:21:04', status_code: 0, verify: 'Face', received: 'Live' },
  { id: 'P2', pin: '1002', person_name: 'Vikram Nair', person_type: 'teacher', device_name: 'Main Gate Face Unit', punch_time: '2026-11-25 08:44:52', status_code: 0, verify: 'Face', received: 'Live' },
  { id: 'P3', pin: '2001', person_name: 'Meera Shah', person_type: 'staff', device_name: 'Admin Block Face Unit', punch_time: '2026-11-25 08:21:15', status_code: 0, verify: 'Face', received: 'Live' },
  { id: 'P4', pin: '1004', person_name: 'Sneha Kapoor', person_type: 'teacher', device_name: 'Staff Room Fingerprint', punch_time: '2026-11-25 09:08:02', status_code: 0, verify: 'Finger', received: 'Live' },
  { id: 'P5', pin: '2003', person_name: 'Rohan Iyer', person_type: 'staff', device_name: 'Staff Room Fingerprint', punch_time: '2026-11-25 08:30:40', status_code: 0, verify: 'Finger', received: 'Live' },
  { id: 'P6', pin: '1047', person_name: '', person_type: '', device_name: 'Main Gate Face Unit', punch_time: '2026-11-25 08:29:47', status_code: 0, verify: 'Face', received: 'Live' },
  { id: 'P7', pin: '1001', person_name: 'Ananya Rao', person_type: 'teacher', device_name: 'Main Gate Face Unit', punch_time: '2026-11-24 16:42:10', status_code: 1, verify: 'Face', received: 'Backlog' },
  { id: 'P8', pin: '1002', person_name: 'Vikram Nair', person_type: 'teacher', device_name: 'Main Gate Face Unit', punch_time: '2026-11-24 16:35:03', status_code: 1, verify: 'Face', received: 'Backlog' },
];

// Daily result per person (what the rules engine writes into attendance_records).
export const SAMPLE_TODAY = [
  { person_id: 'TCH-1024', name: 'Ananya Rao', person_type: 'teacher', designation: 'Senior English Teacher', pin: '1001', first_in: '08:21', last_out: '', hours: '', late_minutes: 0, status: 'Present', flags: [] },
  { person_id: 'TCH-1031', name: 'Vikram Nair', person_type: 'teacher', designation: 'Mathematics Teacher', pin: '1002', first_in: '08:44', last_out: '', hours: '', late_minutes: 4, status: 'Late', flags: [] },
  { person_id: 'TCH-1036', name: 'Sneha Kapoor', person_type: 'teacher', designation: 'Physics Teacher', pin: '1004', first_in: '09:08', last_out: '', hours: '', late_minutes: 28, status: 'Late', flags: [] },
  { person_id: 'TCH-1040', name: 'Arjun Reddy', person_type: 'teacher', designation: 'Telugu Teacher', pin: '1006', first_in: '', last_out: '', hours: '', late_minutes: 0, status: 'Leave', flags: ['Approved leave'] },
  { person_id: 'TCH-1041', name: 'Divya Pillai', person_type: 'teacher', designation: 'Computer Teacher', pin: '1007', first_in: '', last_out: '', hours: '', late_minutes: 0, status: 'Not punched', flags: [] },
  { person_id: 'STF-2108', name: 'Meera Shah', person_type: 'staff', designation: 'HR Coordinator', pin: '2001', first_in: '08:21', last_out: '', hours: '', late_minutes: 0, status: 'Present', flags: [] },
  { person_id: 'STF-2140', name: 'Rohan Iyer', person_type: 'staff', designation: 'Lab Assistant', pin: '2003', first_in: '08:30', last_out: '', hours: '', late_minutes: 0, status: 'Present', flags: [] },
  { person_id: 'STF-2149', name: 'Lakshmi Devi', person_type: 'staff', designation: 'Librarian', pin: '2005', first_in: '', last_out: '', hours: '', late_minutes: 0, status: 'Not punched', flags: [] },
];

export const SAMPLE_SHIFTS = [
  { id: 'SH-1', name: 'Teaching staff', applies_to: 'Teachers', start: '08:30', end: '16:30', grace_minutes: 10, early_leave_minutes: 15, half_day_hours: 4, min_gap_minutes: 2, weekly_off: ['Sunday'], is_default: true },
  { id: 'SH-2', name: 'Support staff', applies_to: 'Staff', start: '08:00', end: '17:00', grace_minutes: 10, early_leave_minutes: 15, half_day_hours: 4, min_gap_minutes: 2, weekly_off: ['Sunday'], is_default: false },
];

export const SAMPLE_ALERT_SETTINGS = { not_punched_by: '09:15', offline_after_minutes: 15, notify_director: true, notify_admin: true };

// Values shown on the "Device setup" card. The developer fills the real host and port.
export const DEVICE_SETUP = { server_address: 'iclock.your-school-domain.in', port: '8081', mode: 'ADMS / Cloud Server', https: 'Off (HTTP only)' };
