export type IncidentCategory = {
  id: string;
  slug: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
};

export type PublicIncidentCategory = {
  id: string;
  slug: string;
  name: string;
};

export function toPublicIncidentCategory(
  category: IncidentCategory,
): PublicIncidentCategory {
  return {
    id: category.id,
    slug: category.slug,
    name: category.name,
  };
}
