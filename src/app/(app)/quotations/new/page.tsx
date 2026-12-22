"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useApp } from "@/lib/store";
import { usePermissions } from "@/lib/hooks";
import { TOWN_NAMES } from "@/lib/data/reference";
import { FormDialog, opt } from "@/components/form-dialog";
import { Notice } from "@/components/shared";

export default function NewQuote() {
  const s = useApp(), router = useRouter(), sp = useSearchParams(), { editQuotes } = usePermissions();
  if (!editQuotes) return <Notice tone="amber">Your role cannot create estimates.</Notice>;
  const open = s.enquiries.filter((e) => !e.archived && !["Won", "Lost"].includes(e.status) && !s.quotations.some((q) => q.enquiryId === e.id)), pre = open.find((e) => e.id === sp.get("enquiry"));
  return <FormDialog open onClose={() => { if (window.location.pathname === "/quotations/new") router.push("/quotations"); }} title="New estimate" description="Start from an enquiry, or choose a customer." submit="Create estimate" initial={{ enquiryId: pre?.id ?? "", town: "Pretoria" }} fields={[{ name: "enquiryId", label: "Enquiry", type: "select", full: true, options: open.map((e) => opt(e.id, `${e.ref} ${e.title}`)) }, { name: "customerId", label: "Customer", type: "select", required: true, full: true, options: s.customers.filter((c) => !c.archived).map((c) => opt(c.id, `${c.name}${c.company ? `, ${c.company}` : ""}`)), show: (v) => !v.enquiryId }, { name: "title", label: "Project title", required: true, full: true, show: (v) => !v.enquiryId }, { name: "town", label: "Town", type: "select", options: TOWN_NAMES, required: true, show: (v) => !v.enquiryId }, { name: "address", label: "Site address", show: (v) => !v.enquiryId }]} onSubmit={(v) => {
    const e = s.enquiries.find((x) => x.id === v.enquiryId), vis = s.visits.find((x) => e && x.enquiryId === e.id);
    const id = s.createQuotation(e ? { customerId: e.customerId, title: e.title, town: e.town, address: e.address, enquiryId: e.id, visitId: vis?.id, scope: vis?.draft?.scope } : { customerId: v.customerId, title: v.title, town: v.town, address: v.address });
    router.replace(`/quotations/${id}`); return new Promise(() => {});
  }} />;
}
