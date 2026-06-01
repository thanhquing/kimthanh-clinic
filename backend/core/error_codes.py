"""Integer error codes for all business logic responses.

Ranges:
  2000–2999  Success but empty / no data
  4000–4999  Client / business logic errors
  5000–5999  Server errors
"""

# ── 2xxx: Success with empty data ───────────────────────────────────────────
EMPTY_RESULT = 2000          # No records found; HTTP 200, data=null/[]

# ── 4xxx: Authentication & authorisation ────────────────────────────────────
AUTH_INVALID = 4001          # Wrong username / password
AUTH_LOCKED = 4002           # Account temporarily locked
AUTH_INACTIVE = 4003         # User account is inactive
AUTH_TOKEN_INVALID = 4004    # JWT missing / invalid / expired

PERM_DENIED = 4010           # Caller lacks required role

# ── 4xxx: Duplicate / conflict ───────────────────────────────────────────────
USER_EXISTS = 4020           # Username already registered
EMAIL_EXISTS = 4021          # Email already registered
LICENSE_EXISTS = 4022        # Doctor license already registered

# ── 4xxx: Validation ────────────────────────────────────────────────────────
VALIDATION = 4030            # Generic validation error (field-level)
PASS_COMPLEXITY = 4031       # Password doesn't meet complexity rules
PASS_INCORRECT = 4032        # Current password is wrong
RESET_TOKEN_BAD = 4033       # Password-reset token invalid or expired

# ── 4xxx: Business logic ────────────────────────────────────────────────────
APPOINTMENT_CONFLICT = 4040  # Scheduling conflict with existing appointment
CANNOT_SELF_DELETE = 4041    # User cannot delete their own account
INVALID_BILL_OP = 4042       # Invalid billing operation (e.g. paying a paid bill)
LEAD_CREATE_FAIL = 4043      # Failed to create lead
STOCK_INSUFFICIENT = 4045    # Inventory: not enough stock to dispense (TASK-UI-19.5)
STOCK_BATCH_HAS_MOVEMENTS = 4046  # Inventory: can't delete batch that already had dispenses
STOCK_EXPIRED_BATCH = 4047   # Inventory: can't dispense from an already-expired batch

# ── 5xxx: Server errors ──────────────────────────────────────────────────────
SERVER_ERROR = 5000          # Unexpected internal error
