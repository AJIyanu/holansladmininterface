import Image from "next/image";
import type { ClientQuotation } from "@/features/procurement/types";

export function QuotationTemplate({
  quotation,
}: {
  quotation: ClientQuotation;
}) {
  const money = (value: string) =>
    new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency: quotation.currency,
    }).format(Number(value));
  const totals = [
    ["Sub-total", quotation.totals.subtotal],
    ...(Number(quotation.totals.discount) > 0
      ? [
          ["Discount", quotation.totals.discount],
          ["Net subtotal", quotation.totals.net],
        ]
      : []),
    ...(Number(quotation.totals.tax) > 0
      ? [
          [
            `VAT (${Number(quotation.tax_rate).toLocaleString("en-NG")}%)`,
            quotation.totals.tax,
          ],
        ]
      : []),
    ["TOTAL", quotation.totals.total],
  ];
  return (
    <section
      aria-label="Quotation preview"
      className="mx-auto w-full max-w-[800px] rounded border bg-white px-4 py-10 text-sm text-gray-800 shadow-md sm:px-11"
    >
      <header className="mb-6 flex justify-end text-right">
        <div>
          <Image
            src="/HolanSL_logo_Full_color_Horizontal.webp"
            alt="Holan Integrated Services Limited"
            width={180}
            height={70}
            className="mb-3 ml-auto h-auto w-[180px]"
          />
          <div className="text-xs leading-relaxed">
            <p className="font-semibold">Website: www.holansl.com</p>
            <p>Email: info@holansl.com</p>
            <p>WhatsApp: 2348073033767, 2348090964567</p>
            <p>
              24, Damin Plaza, MKO Abiola Way, Ringroad, Ibadan, Oyo, Nigeria.
            </p>
          </div>
        </div>
      </header>
      <h2 className="mb-7 text-right text-[28px] font-bold tracking-wide">
        QUOTATION
      </h2>
      <div className="mb-7 break-words leading-relaxed">
        <p>
          <strong>Quoted to:</strong>
        </p>
        <p>{quotation.client_name}</p>
        <p>
          <strong className="inline-block min-w-[110px]">Date:</strong>{" "}
          {quotation.quotation_date}
        </p>
        <p>
          <strong className="inline-block min-w-[110px]">Quotation No:</strong>{" "}
          {quotation.reference}
        </p>
        <p>
          <strong className="inline-block min-w-[110px]">Revision:</strong>{" "}
          {quotation.version}
        </p>
        {quotation.expires_on && (
          <p>
            <strong className="inline-block min-w-[110px]">Expiry:</strong>{" "}
            {quotation.expires_on}
          </p>
        )}
      </div>
      <table className="w-full table-fixed border-collapse text-xs sm:text-sm">
        <thead>
          <tr className="bg-primary text-primary-foreground">
            <th className="w-[9%] p-2 text-left">S/N</th>
            <th className="w-[34%] p-2 text-left">ITEMS</th>
            <th className="w-[21%] p-2 text-right">PRICE</th>
            <th className="w-[15%] p-2 text-right">QTY</th>
            <th className="w-[21%] p-2 text-right">AMOUNT</th>
          </tr>
        </thead>
        <tbody>
          {quotation.items.map((item, index) => (
            <tr
              key={item.id}
              className="border-b border-gray-200 align-top [&>td]:break-words [&>td]:px-2 [&>td]:py-3.5"
            >
              <td>{index + 1}</td>
              <td className="whitespace-pre-wrap">{item.description}</td>
              <td className="text-right">{money(item.unit_price)}</td>
              <td className="text-right">
                {Number(item.quantity).toLocaleString("en-NG")} {item.unit}
              </td>
              <td className="text-right">{money(item.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="ml-auto w-full max-w-80">
        {totals.map(([label, value]) => (
          <div
            key={label}
            className={`flex justify-between gap-3 px-3.5 py-2.5 ${label === "TOTAL" ? "bg-primary font-bold text-primary-foreground" : "border-b border-gray-200 bg-gray-100"}`}
          >
            <dt>{label}</dt>
            <dd className="break-words text-right font-semibold">
              {label === "Discount" ? "−" : ""}
              {money(value)}
            </dd>
          </div>
        ))}
      </dl>
      {quotation.notes && (
        <div className="mt-6 whitespace-pre-wrap break-words">
          <strong>Notes</strong>
          <p>{quotation.notes}</p>
        </div>
      )}
      {quotation.terms && (
        <div className="mt-4 whitespace-pre-wrap break-words">
          <strong>Terms</strong>
          <p>{quotation.terms}</p>
        </div>
      )}
      <div className="mt-16 grid grid-cols-2 gap-8 text-center text-xs text-gray-600">
        {["For the client", "For Holan Mgt"].map((label) => (
          <div key={label}>
            <div className="mx-auto mb-2 w-full max-w-56 border-t border-gray-600" />
            <p>{label}</p>
            <p>Signature and Date</p>
          </div>
        ))}
      </div>
    </section>
  );
}
