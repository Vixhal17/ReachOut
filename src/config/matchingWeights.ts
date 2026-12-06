export const MATCHING_WEIGHTS = {
  shared_college: 30,
  shared_company: 30,
  skill_sector_overlap: 15,
  interest_overlap: 10,
  city_match: 10,
  role_fit: 5,
} as const;

export const MAX_SCORE =
  MATCHING_WEIGHTS.shared_college +
  MATCHING_WEIGHTS.shared_company +
  MATCHING_WEIGHTS.skill_sector_overlap +
  MATCHING_WEIGHTS.interest_overlap +
  MATCHING_WEIGHTS.city_match +
  MATCHING_WEIGHTS.role_fit;
