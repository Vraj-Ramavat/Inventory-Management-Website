import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/utils/auth";
import { logger } from "@/lib/logger";
import {
  getCategoryExportStats,
  getProductExportStats,
  getSupplierExportStats,
  getWarehouseExportStats,
} from "@/lib/server/export-sales-stats";

function parseIds(searchParams: URLSearchParams) {
  const rawIds = searchParams.get("ids") ?? "";
  return rawIds
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
}

export async function GET(request: NextRequest) {
  try {
    const session = await getSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const entity = searchParams.get("entity");
    const ids = parseIds(searchParams);

    if (!entity || ids.length === 0) {
      return NextResponse.json({ error: "Missing entity or ids" }, { status: 400 });
    }

    if (entity === "products") {
      const stats = await getProductExportStats(session.id, ids);
      return NextResponse.json({ stats: Object.fromEntries(stats) });
    }

    if (entity === "categories") {
      const stats = await getCategoryExportStats(session.id, ids);
      return NextResponse.json({ stats: Object.fromEntries(stats) });
    }

    if (entity === "suppliers") {
      const stats = await getSupplierExportStats(session.id, ids);
      return NextResponse.json({ stats: Object.fromEntries(stats) });
    }

    if (entity === "warehouses") {
      const stats = await getWarehouseExportStats(session.id, ids);
      return NextResponse.json({ stats: Object.fromEntries(stats) });
    }

    return NextResponse.json({ error: "Unsupported entity" }, { status: 400 });
  } catch (error) {
    logger.error("Error generating export stats:", error);
    return NextResponse.json({ error: "Failed to generate export stats" }, { status: 500 });
  }
}
