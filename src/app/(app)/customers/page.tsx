"use client";
import { Plus } from "lucide-react";
import { useApp } from "@/lib/store";
import { openModal } from "@/lib/store/ui";
import { CUSTOMER_TYPES, TOWN_NAMES } from "@/lib/data/reference";
import { DataTable, Two } from "@/components/data-table";
import { Button } from "@/components/ui/primitives";
import { PageHeader, StatusBadge } from "@/components/shared";
import { fmtDate } from "@/lib/utils";

export default function CustomersPage() {
  const s = useApp(), n = (k: "enquiries" | "quotations" | "projects", id: string) => (s[k] as { customerId: string }[]).filter((x) => x.customerId === id).length;
  return <div><PageHeader title="Customers" description={`${s.customers.filter((c) => !c.archived).length} active customers`} actions={<Button size="sm" onClick={() => openModal("customer")} data-testid="new-customer"><Plus /> New customer</Button>} />
    <DataTable rows={s.customers} href={(c) => `/customers/${c.id}`} exportName="customers" testId="customers-table" initial={{ state: "Active" }} search={(c) => `${c.name} ${c.company} ${c.email} ${c.phone} ${c.town}`} searchPlaceholder="Search customers" filters={[{ key: "type", label: "Type", options: CUSTOMER_TYPES, get: (c) => c.type }, { key: "town", label: "Town", options: TOWN_NAMES, get: (c) => c.town }, { key: "state", label: "Status", options: ["Active", "Archived"], get: (c) => (c.archived ? "Archived" : "Active") }]}
      columns={[{ key: "name", header: "Customer", cell: (c) => <Two a={c.name} b={c.company || "Private customer"} />, sort: (c) => c.name, csv: (c) => c.name }, { key: "company", header: "Company", cell: () => null, className: "hidden", csv: (c) => c.company }, { key: "type", header: "Type", cell: (c) => c.type, sort: (c) => c.type, csv: (c) => c.type }, { key: "contact", header: "Contact", cell: (c) => <span className="block max-w-[190px]"><Two a={c.phone} b={c.email} /></span>, csv: (c) => `${c.phone} ${c.email}` }, { key: "town", header: "Town", cell: (c) => c.town, sort: (c) => c.town, csv: (c) => c.town }, { key: "enq", header: "Enquiries", right: true, cell: (c) => n("enquiries", c.id), sort: (c) => n("enquiries", c.id), csv: (c) => n("enquiries", c.id) }, { key: "quo", header: "Quotations", right: true, cell: (c) => n("quotations", c.id), sort: (c) => n("quotations", c.id), csv: (c) => n("quotations", c.id) }, { key: "prj", header: "Projects", right: true, cell: (c) => n("projects", c.id), sort: (c) => n("projects", c.id), csv: (c) => n("projects", c.id) }, { key: "since", header: "Since", cell: (c) => <span className="whitespace-nowrap text-xs text-muted">{fmtDate(c.createdAt)}</span>, sort: (c) => c.createdAt }, { key: "st", header: "Status", cell: (c) => <StatusBadge status={c.archived ? "Archived" : "Active"} /> }]} /></div>;
}
