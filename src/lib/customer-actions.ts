"use server";

/**
 * Favourites: one table for every kind of thing (salon, stylist, spa, product).
 * Multiple saved addresses are on hold for now - a booking keeps its own address copy.
 */

import { revalidatePath } from "./revalidate";
import { db } from "./db";
import { currentUser } from "./session";

const TYPES = ["SALON", "STYLIST", "SPA", "PRODUCT"] as const;
export type FavoriteTypeName = (typeof TYPES)[number];

async function me() {
  const user = await currentUser();
  return user ?? null;
}

/** the heart button: one tap saves, the next removes */
export async function toggleFavorite(input: { targetType: string; targetId: string }) {
  const user = await me();
  if (!user) return { error: "لازم تسجلي دخول الأول", saved: false };
  const targetType = TYPES.includes(input.targetType as FavoriteTypeName) ? (input.targetType as FavoriteTypeName) : null;
  if (!targetType || !input.targetId) return { error: "عنصر غير معروف", saved: false };

  const existing = await db.favorite.findUnique({
    where: { userId_targetType_targetId: { userId: user.id, targetType, targetId: input.targetId } },
  });
  if (existing) {
    await db.favorite.delete({ where: { id: existing.id } });
    revalidatePath("/favorites");
    return { saved: false };
  }
  await db.favorite.create({ data: { userId: user.id, targetType, targetId: input.targetId } });
  revalidatePath("/favorites");
  return { saved: true };
}

export async function favoritesFor(userId: string) {
  const rows = await db.favorite.findMany({ where: { userId }, orderBy: { createdAt: "desc" } });
  const ids = (t: FavoriteTypeName) => rows.filter((r) => r.targetType === t).map((r) => r.targetId);
  const salonIds: string[] = [...ids("SALON"), ...ids("SPA"), ...ids("STYLIST")];
  const [salons, products] = await Promise.all([
    salonIds.length
      ? db.salon.findMany({
          where: { id: { in: salonIds } },
          include: { services: { where: { isActive: true }, orderBy: { price: "asc" }, take: 1 } },
        })
      : [],
    // the shop is not built yet: products stay empty until the Product model lands
    [] as { id: string; name: string }[],
  ]);
  const byType = (t: FavoriteTypeName) => {
    const set = new Set(ids(t));
    return salons.filter((s: { id: string }) => set.has(s.id));
  };
  return {
    salons: byType("SALON"),
    stylists: byType("STYLIST"),
    spas: byType("SPA"),
    products: products as any[],
    total: rows.length,
  };
}
