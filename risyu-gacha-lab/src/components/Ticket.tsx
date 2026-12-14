import { CURRENCY } from "@/lib/currency";

/** チケット画像と枚数（単位付き）。 */
export function TicketIcon({ className = "h-5 w-auto" }: { className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/ui/ticket.png" alt="" aria-hidden="true" className={`inline-block align-middle ${className}`} />;
}
export function Tickets({ n, className }: { n: number; className?: string }) {
  return <span className={className}><TicketIcon /> {n.toLocaleString("ja-JP")}{CURRENCY}</span>;
}
