"""dog full profile: enums for categorical fields + medical/behavior/compatibility columns

Existing rows are preserved:
  * sterilized -> is_neutered (renamed, data kept)
  * age_months is dropped (replaced by age_group + approx_birth_date)
  * new NOT NULL columns are backfilled with neutral placeholder values for legacy rows
    (re-run `python -m database.seed` to refresh the demo dogs, or edit real dogs by hand).
"""
from alembic import op
import sqlalchemy as sa

revision = "a1b2c3d4e5f6"
down_revision = "70fca20ef974"
branch_labels = None
depends_on = None


def _enum(*values: str) -> sa.Enum:
    return sa.Enum(*values, native_enum=False, length=30, create_constraint=False)


AGE_GROUP = ("puppy", "junior", "young_adult", "adult", "senior")
SIZE = ("toy", "small", "medium", "large", "giant")
SEX = ("male", "female")

# column -> (enum values, placeholder for legacy rows)
NEW_ENUM_COLUMNS = {
    "age_group": (AGE_GROUP, "adult"),
    "coat_type": (("short", "medium", "long", "wirehaired", "hairless_hypoallergenic"), "short"),
    "shedding_level": (("minimal", "low", "medium", "high"), "medium"),
    "temperament": (("shy", "calm", "friendly", "playful", "independent"), "friendly"),
    "energy_level": (("calm", "low", "moderate", "energetic", "very_energetic"), "moderate"),
    "trainability": (("very_easy", "easy", "moderate", "hard", "stubborn"), "moderate"),
    "barking_level": (("quiet", "occasional", "moderate", "frequent", "very_vocal"), "moderate"),
    # most restrictive placeholders, so legacy rows are never shown as "fits any family"
    "compatibility": (("any_family", "dogs_and_kids", "dogs_only", "single_pet", "adults_only"), "adults_only"),
    "can_stay_alone": (("yes_hours", "yes_short", "no_separation_anxiety", "unknown"), "unknown"),
    "yard_requirement": (("required", "preferred", "not_required"), "preferred"),
}
# column -> placeholder
NEW_BOOL_COLUMNS = {
    "is_microchipped": False, "is_vaccinated": False, "has_special_medical_needs": False,
    "leash_trained": False, "car_trained": False, "food_aggression": False, "prey_drive": False,
    "other_behavioral_issues": False, "can_climb_stairs": True,
}


def upgrade() -> None:
    # --- clean legacy data before tightening constraints ---
    op.execute("UPDATE dogs SET breed = 'Mixed' WHERE breed IS NULL OR TRIM(breed) = ''")
    op.execute("UPDATE dogs SET sex = LOWER(TRIM(sex))")
    op.execute("UPDATE dogs SET size = LOWER(TRIM(size))")
    op.execute("UPDATE dogs SET size = 'medium' WHERE size IS NULL OR size NOT IN "
               "('toy','small','medium','large','giant')")

    with op.batch_alter_table("dogs") as batch:
        batch.alter_column("sterilized", new_column_name="is_neutered", existing_type=sa.Boolean(),
                           existing_nullable=False)
        batch.drop_column("age_months")
        batch.alter_column("box_number", existing_type=sa.String(20), nullable=True)
        batch.alter_column("breed", existing_type=sa.String(80), nullable=False)
        batch.alter_column("sex", existing_type=sa.String(10), type_=_enum(*SEX), existing_nullable=False)
        batch.alter_column("size", existing_type=sa.String(20), type_=_enum(*SIZE),
                           existing_nullable=True, nullable=False)
        batch.add_column(sa.Column("approx_birth_date", sa.String(7), nullable=True))
        for name, (values, placeholder) in NEW_ENUM_COLUMNS.items():
            batch.add_column(sa.Column(name, _enum(*values), nullable=False, server_default=placeholder))
        for name, placeholder in NEW_BOOL_COLUMNS.items():
            batch.add_column(sa.Column(name, sa.Boolean(), nullable=False,
                                       server_default=sa.true() if placeholder else sa.false()))

    # the placeholders were only needed to fill existing rows; new rows must supply real values
    with op.batch_alter_table("dogs") as batch:
        for name in (*NEW_ENUM_COLUMNS, *NEW_BOOL_COLUMNS):
            batch.alter_column(name, server_default=None)


def downgrade() -> None:
    with op.batch_alter_table("dogs") as batch:
        for name in (*NEW_ENUM_COLUMNS, *NEW_BOOL_COLUMNS, "approx_birth_date"):
            batch.drop_column(name)
        batch.add_column(sa.Column("age_months", sa.Integer(), nullable=True))
        batch.alter_column("size", existing_type=_enum(*SIZE), type_=sa.String(20),
                           existing_nullable=False, nullable=True)
        batch.alter_column("sex", existing_type=_enum(*SEX), type_=sa.String(10), existing_nullable=False)
        batch.alter_column("breed", existing_type=sa.String(80), nullable=True)
        batch.alter_column("box_number", existing_type=sa.String(20), nullable=False)
        batch.alter_column("is_neutered", new_column_name="sterilized", existing_type=sa.Boolean(),
                           existing_nullable=False)
