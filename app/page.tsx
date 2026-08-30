import { EquityDashboard } from "@/components/dashboard/equity-dashboard";
import { getDefaultSymbol, getQuotePollInterval } from "@/lib/env";

type Props = { searchParams: Promise<{ symbol?: string | string[] }> };

export default async function Home({ searchParams }: Props) {
  const requested = (await searchParams).symbol;
  const candidate = (Array.isArray(requested) ? requested[0] : requested)?.trim().toUpperCase();
  const initialSymbol = candidate && /^[A-Z0-9.-]{1,10}$/.test(candidate) ? candidate : getDefaultSymbol();
  return <EquityDashboard defaultSymbol={initialSymbol} pollInterval={getQuotePollInterval()} />;
}
