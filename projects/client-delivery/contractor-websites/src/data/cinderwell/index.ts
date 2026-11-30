// Typed placeholders for cinderwell seed data (docs/SPEC.md section 7.1). Content arrives in its slice.
import type {
  ChangeOrder,
  Invoice,
  Notification,
  PortalProject,
} from "@/lib/types";
import portalProjectJson from "./portal-project.json";
import changeOrdersJson from "./change-orders.json";
import invoicesJson from "./invoices.json";
import notificationsJson from "./notifications.json";

export const portalProject: PortalProject = portalProjectJson;
export const changeOrders: ChangeOrder[] = changeOrdersJson;
export const invoices: Invoice[] = invoicesJson;
export const notifications: Notification[] = notificationsJson;
