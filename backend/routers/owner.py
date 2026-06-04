"""Platform-owner router (OWNER-01).

Shell for the `super_owner` operator area. Every route is guarded by
`perms.require_super_owner`, so clinic roles (admin/doctor/staff/...) get 403.
Clinic-management, subscription and billing endpoints land in later OWNER-* tasks;
this module currently exposes only the dashboard placeholder so the FE `/owner`
shell has a backend to talk to.
"""

import logging

from fastapi import APIRouter, Depends

from backend import models, schemas
from backend.core import permissions as perms
from backend.core import responses as R

router = APIRouter(prefix="/owner", tags=["Platform Owner"])
logger = logging.getLogger(__name__)


@router.get("/dashboard", response_model=schemas.StandardResponse[dict])
async def owner_dashboard(
    current_user: models.User = Depends(perms.require_super_owner),
):
    """Placeholder owner landing payload — proves owner access works (OWNER-01).

    Real platform metrics (clinic counts, MRR, due-soon, pilot slots) arrive with
    OWNER-02+ once the `clinics` registry exists.
    """
    return R.ok({
        "owner": current_user.username,
        "clinics_total": 0,
        "message": "Owner area is live. Clinic registry lands in OWNER-02.",
    })
