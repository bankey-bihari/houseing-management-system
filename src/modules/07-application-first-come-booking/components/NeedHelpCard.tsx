import { Headset, Phone } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/components/ui/card";

/** Support contact card shown in the booking wizard's sidebar, right below pricing. */
export function NeedHelpCard() {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Headset aria-hidden className="size-4" /> Need Help?
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 text-sm">
        <p className="flex items-center gap-2 text-muted-foreground">
          <Phone aria-hidden className="size-3.5" /> Call us at 080-XXXX XXXX
        </p>
        <p className="text-xs text-muted-foreground">(Mon - Sat | 10 AM - 6 PM)</p>
      </CardContent>
    </Card>
  );
}
