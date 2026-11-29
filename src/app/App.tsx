import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "react-router-dom";
import { IdentityProvider } from "@/auth/IdentityProvider";
import { Toaster } from "@/shared/components/ui/sonner";
import { router } from "./router";

const queryClient = new QueryClient();

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <IdentityProvider>
        <RouterProvider router={router} />
        <Toaster />
      </IdentityProvider>
    </QueryClientProvider>
  );
}
