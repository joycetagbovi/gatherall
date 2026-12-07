"use client";
import { Printer } from "lucide-react";
import { Button } from "./ui";
export function PrintButton() {
  return <Button type="button" variant="outline" className="print-hide" onClick={() => window.print()}><Printer size={16} /> Print</Button>;
}
