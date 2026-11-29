/** Fixtures — F06-002 Citizen Profile. docs/04-MOCK-DATA-STRATEGY.md §2. */
import type { Citizen } from "@/domain/types";

export const CITIZENS: Citizen[] = [
  {
    id: "CIT-3001",
    name: "Ramesh Kumar",
    mobile: "9876543210",
    email: "ramesh.kumar@example.com",
    status: "verified",
    guardianName: "Suresh Kumar",
    dob: "1988-04-12",
    gender: "male",
    aadhaar: "XXXX-XXXX-4321",
    pan: "ABCPK1234E",
    address: {
      line1: "12, 4th Cross, Jayanagar",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560041",
    },
  },
  {
    id: "CIT-3002",
    name: "Lakshmi Devi",
    mobile: "9876543211",
    email: "lakshmi.devi@example.com",
    status: "verified",
    guardianName: "Krishna Devi",
    dob: "1990-07-22",
    gender: "female",
    aadhaar: "XXXX-XXXX-5544",
    address: {
      line1: "45, 8th Main, Malleswaram",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560003",
    },
  },
  {
    id: "CIT-3003",
    name: "Arjun Patil",
    mobile: "9876543212",
    status: "verified",
    dob: "1985-11-03",
    gender: "male",
  },
  {
    id: "CIT-3004",
    name: "Farida Sheikh",
    mobile: "9876543213",
    status: "pending-verification",
  },
];
