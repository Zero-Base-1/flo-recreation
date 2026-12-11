from pydantic import BaseModel


class BduiOption(BaseModel):
    id: str
    label: str
    subtitle: str | None = None
    icon: str | None = None


class BduiStep(BaseModel):
    step_id: str
    type: str  # single_select | multi_select | date_picker | number_stepper | privacy_toggle
    title: str
    subtitle: str
    field_key: str
    required: bool = True
    options: list[BduiOption] = []
    min_value: int | None = None
    max_value: int | None = None
    default_value: str | int | bool | None = None


class BduiOnboardingFlow(BaseModel):
    schema_version: str
    flow_id: str
    steps: list[BduiStep]


def get_onboarding_flow() -> BduiOnboardingFlow:
    """Server-driven onboarding JSON schema matching Flo's BDUI survey pattern."""
    return BduiOnboardingFlow(
        schema_version="2026.1",
        flow_id="flo_core_onboarding_v1",
        steps=[
            BduiStep(
                step_id="goal",
                type="single_select",
                title="What brings you to Flo?",
                subtitle="We personalize your cycle ring, insights, and reminders around your goal.",
                field_key="goal",
                default_value="track_cycle",
                options=[
                    BduiOption(id="track_cycle", label="Track my cycle", subtitle="Predict periods & PMS"),
                    BduiOption(id="ttc", label="Get pregnant", subtitle="Pinpoint ovulation & fertile window"),
                    BduiOption(id="understand_body", label="Understand my body", subtitle="Spot symptom & mood patterns"),
                ],
            ),
            BduiStep(
                step_id="last_period",
                type="date_picker",
                title="When did your last period start?",
                subtitle="You can adjust this anytime on the calendar.",
                field_key="last_period_start",
                required=True,
            ),
            BduiStep(
                step_id="cycle_length",
                type="number_stepper",
                title="How long is your typical cycle?",
                subtitle="Count from day 1 of one period to day 1 of the next (average is 28–29 days).",
                field_key="typical_cycle_length",
                min_value=21,
                max_value=45,
                default_value=29,
            ),
            BduiStep(
                step_id="age_band",
                type="single_select",
                title="Which age range are you in?",
                subtitle="Helps calibrate our population cycle-length prior.",
                field_key="age_band",
                default_value="20_29",
                options=[
                    BduiOption(id="under_20", label="Under 20"),
                    BduiOption(id="20_29", label="20–29"),
                    BduiOption(id="30_39", label="30–39"),
                    BduiOption(id="40_49", label="40–49"),
                    BduiOption(id="50_plus", label="50+"),
                ],
            ),
            BduiStep(
                step_id="privacy_mode",
                type="privacy_toggle",
                title="Choose your privacy mode",
                subtitle="Anonymous Mode uses local encrypted storage + OHTTP relay with zero PII.",
                field_key="anonymous_mode",
                default_value=True,
                options=[
                    BduiOption(
                        id="anonymous",
                        label="Anonymous Mode (Recommended)",
                        subtitle="No email, no name, IP-stripped relay requests",
                    ),
                    BduiOption(
                        id="standard",
                        label="Standard Sync Mode",
                        subtitle="Optional cloud backup across devices",
                    ),
                ],
            ),
        ],
    )
