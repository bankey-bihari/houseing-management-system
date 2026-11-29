import { useQuery } from "@tanstack/react-query";
import { applicationsGateway } from "../mocks/gateway";
import { parkingGateway } from "@/modules/04-flats-villas-inventory-status/mocks/gateway";
import { parkingSlotsTotal } from "@/domain/calculations";
import type { ParkingSlot } from "@/domain/types";

/**
 * Single source of truth for turning a stored `Application.parkingSlotIds`
 * into full records + a total. Used by every step that only needs to
 * *display* parking (as opposed to Select Property, which picks it).
 */
export function useApplicationParkingSlots(applicationId?: string): {
  parkingSlots: ParkingSlot[];
  parkingTotal: number;
  isLoading: boolean;
} {
  const { data: application, isLoading: loadingApplication } = useQuery({
    queryKey: ["applications", applicationId],
    queryFn: () => applicationsGateway.get(applicationId!),
    enabled: !!applicationId,
  });

  const parkingSlotIds = application?.parkingSlotIds ?? [];

  const { data: parkingSlots, isLoading: loadingSlots } = useQuery({
    queryKey: ["parkingSlots", "byIds", parkingSlotIds],
    queryFn: () => parkingGateway.getParkingSlotsByIds(parkingSlotIds),
    enabled: parkingSlotIds.length > 0,
  });

  return {
    parkingSlots: parkingSlots ?? [],
    parkingTotal: parkingSlotsTotal(parkingSlots ?? []),
    isLoading: loadingApplication || loadingSlots,
  };
}
