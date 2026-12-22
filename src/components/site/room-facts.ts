import { inr, plural } from "@/lib/format";
import type { RoomView } from "@/lib/site-types";

export function roomFacts(room: RoomView): [string, string][] {
  return [
    ["Sleeps", plural(room.capacity, "guest")],
    ["Beds", room.bedSetup],
    ...(room.floorArea ? [["Floor area", `${room.floorArea} sq ft`] as [string, string]] : []),
    ["From", room.baseRate ? `${inr(room.baseRate)} a night` : "Rate on request"],
  ];
}
