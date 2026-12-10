import { createClient } from "@/lib/supabase/server";
import type { Auction, AuctionBid } from "@/lib/auctions";
import { AuctionPanel } from "./auction-panel";

/** Server time, read after the data is loaded. */
const requestTime = () => Date.now();

/**
 * The car's running auction, or the last one that ended in the past 3 days (async: wrap in Suspense).
 * Nothing at all before 0025_auctions.sql is run or when there is no auction.
 */
export async function AuctionSection({ carId, sellerId }: { carId: string; sellerId: string }) {
  const supabase = await createClient();
  const [{ data: rows, error }, { data: userData }] = await Promise.all([
    supabase
      .from("auctions")
      .select("id, car_id, seller_id, start_price, min_increment, current_price, bid_count, ends_at, status, created_at")
      .eq("car_id", carId)
      .in("status", ["open", "ended", "accepted"])
      .order("created_at", { ascending: false })
      .limit(1),
    supabase.auth.getUser(),
  ]);
  const auction = (rows?.[0] ?? null) as Auction | null;
  if (error || !auction) return null;
  // Results older than 3 days are not worth showing.
  if (auction.status !== "open" && Date.parse(auction.ends_at) < requestTime() - 3 * 86_400_000) return null;

  const { data: history } = await supabase.rpc("auction_bid_history", { p_auction: auction.id });
  const user = userData.user;
  const viewer = !user ? "anon" : user.id === sellerId ? "seller" : "bidder";
  return (
    <AuctionPanel
      auction={auction}
      history={(history ?? []) as AuctionBid[]}
      viewer={viewer}
      loginHref={`/login?next=${encodeURIComponent(`/cars/${carId}`)}`}
    />
  );
}
