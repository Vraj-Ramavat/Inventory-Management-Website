export type ExportEntity = "products" | "categories" | "suppliers" | "warehouses";

type ExportStatsResponse = {
  stats: Record<string, Record<string, number>>;
};

export async function fetchExportStats(entity: ExportEntity, ids: string[]) {
  if (ids.length === 0) {
    return {} as Record<string, Record<string, number>>;
  }

  const searchParams = new URLSearchParams({
    entity,
    ids: ids.join(","),
  });

  const response = await fetch(`/api/admin/export-stats?${searchParams.toString()}`, {
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error("Failed to fetch export statistics");
  }

  const data = (await response.json()) as ExportStatsResponse;
  return data.stats ?? {};
}
