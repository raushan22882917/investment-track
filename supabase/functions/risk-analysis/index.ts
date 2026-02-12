import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// ── Volatility & Liquidity profiles per asset class ──
const ASSET_PROFILES: Record<string, { volatility: number; liquidity: number; label: string }> = {
  stocks:       { volatility: 0.8, liquidity: 1.0, label: "Stocks" },
  Stocks:       { volatility: 0.8, liquidity: 1.0, label: "Stocks" },
  crypto:       { volatility: 1.0, liquidity: 0.9, label: "Crypto" },
  Crypto:       { volatility: 1.0, liquidity: 0.9, label: "Crypto" },
  gold:         { volatility: 0.4, liquidity: 0.85, label: "Gold" },
  Gold:         { volatility: 0.4, liquidity: 0.85, label: "Gold" },
  real_estate:  { volatility: 0.3, liquidity: 0.15, label: "Real Estate" },
  "Real Estate":{ volatility: 0.3, liquidity: 0.15, label: "Real Estate" },
  fixed_income: { volatility: 0.1, liquidity: 0.5, label: "Fixed Income" },
  "Fixed Income":{ volatility: 0.1, liquidity: 0.5, label: "Fixed Income" },
  mutual_funds: { volatility: 0.5, liquidity: 0.85, label: "Mutual Funds" },
  p2p_lending:  { volatility: 0.6, liquidity: 0.2, label: "P2P Lending" },
  startups:     { volatility: 1.0, liquidity: 0.05, label: "Startups" },
  alternatives: { volatility: 0.5, liquidity: 0.1, label: "Alternatives" },
  insurance:    { volatility: 0.05, liquidity: 0.1, label: "Insurance/ULIP" },
  cash:         { volatility: 0.0, liquidity: 1.0, label: "Cash" },
  Loan:         { volatility: 0.0, liquidity: 0.0, label: "Loan" },
};

function getProfile(type: string) {
  return ASSET_PROFILES[type] || { volatility: 0.5, liquidity: 0.5, label: type };
}

function pct(value: number, total: number) {
  return total > 0 ? Math.round((value / total) * 10000) / 100 : 0;
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader! } } }
    );

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const uid = user.id;

    // ── Fetch ALL asset tables in parallel ──
    const [
      { data: mainAssets },
      { data: realEstate },
      { data: mutualFunds },
      { data: fixedIncome },
      { data: p2pLending },
      { data: startups },
      { data: alternatives },
      { data: insurance },
    ] = await Promise.all([
      supabase.from("assets").select("*").eq("user_id", uid),
      supabase.from("real_estate_assets").select("*").eq("user_id", uid),
      supabase.from("mutual_fund_assets").select("*").eq("user_id", uid),
      supabase.from("fixed_income_details").select("*").eq("user_id", uid),
      supabase.from("p2p_lending_assets").select("*").eq("user_id", uid),
      supabase.from("startup_investments").select("*").eq("user_id", uid),
      supabase.from("alternative_investments").select("*").eq("user_id", uid),
      supabase.from("insurance_assets").select("*").eq("user_id", uid),
    ]);

    // ── Normalize all holdings into a unified shape ──
    interface Holding {
      id: string;
      name: string;
      assetClass: string;
      value: number;
      invested: number;
      country: string;
      sector: string;
      instrument: string;
    }

    const holdings: Holding[] = [];

    // Main assets table (stocks, crypto, gold, etc.)
    for (const a of mainAssets || []) {
      const val = Number(a.current_value) || Number(a.invested_amount) || 0;
      holdings.push({
        id: a.id, name: a.name, assetClass: a.type,
        value: val, invested: Number(a.invested_amount) || 0,
        country: a.country || "India", sector: a.sector || "Unknown",
        instrument: ["stocks", "Stocks"].includes(a.type) ? "Equity (Direct)" :
                    ["crypto", "Crypto"].includes(a.type) ? "Crypto" :
                    ["gold", "Gold"].includes(a.type) ? "Commodity" : a.type,
      });
    }

    // Real estate
    for (const a of realEstate || []) {
      const own = (Number(a.ownership_percent) || 100) / 100;
      const val = Number(a.current_estimated_value) || (Number(a.purchase_price) || 0) * own;
      holdings.push({
        id: a.id, name: a.property_name, assetClass: "real_estate",
        value: val, invested: (Number(a.purchase_price) || 0) * own,
        country: a.country || "India", sector: "Real Estate",
        instrument: "Real Estate",
      });
    }

    // Mutual funds
    for (const a of mutualFunds || []) {
      const val = (Number(a.units_held) || 0) * (Number(a.latest_nav) || 0) || Number(a.invested_amount) || 0;
      holdings.push({
        id: a.id, name: a.fund_name, assetClass: "mutual_funds",
        value: val, invested: Number(a.invested_amount) || 0,
        country: "India", sector: a.fund_category === "equity" ? "Equity MF" : a.fund_category === "debt" ? "Debt MF" : "Hybrid MF",
        instrument: "Mutual Funds",
      });
    }

    // Fixed income
    for (const a of fixedIncome || []) {
      const val = Number(a.principal_amount) || 0;
      holdings.push({
        id: a.id, name: a.instrument_name, assetClass: "fixed_income",
        value: val, invested: val,
        country: "India", sector: "Fixed Income",
        instrument: a.instrument_type === "fd" ? "Fixed Deposit" : a.instrument_type === "ppf" ? "PPF" : "Bonds",
      });
    }

    // P2P lending
    for (const a of p2pLending || []) {
      const val = Number(a.principal) || 0;
      holdings.push({
        id: a.id, name: `${a.platform_name} - ${a.borrower_id || "Loan"}`, assetClass: "p2p_lending",
        value: val, invested: val,
        country: "India", sector: "P2P Lending",
        instrument: "P2P Lending",
      });
    }

    // Startups
    for (const a of startups || []) {
      const eqPct = (Number(a.equity_percent) || 0) / 100;
      const val = (Number(a.current_valuation) || 0) * eqPct || Number(a.invested_amount) || 0;
      holdings.push({
        id: a.id, name: a.startup_name, assetClass: "startups",
        value: val, invested: Number(a.invested_amount) || 0,
        country: "India", sector: "Startups",
        instrument: "Startup Equity",
      });
    }

    // Alternatives
    for (const a of alternatives || []) {
      const val = Number(a.estimated_current_value) || Number(a.purchase_price) || 0;
      holdings.push({
        id: a.id, name: a.asset_name, assetClass: "alternatives",
        value: val, invested: Number(a.purchase_price) || 0,
        country: "India", sector: a.category || "Alternatives",
        instrument: "Alternative Assets",
      });
    }

    // Insurance
    for (const a of insurance || []) {
      const freqMap: Record<string, number> = { monthly: 12, quarterly: 4, "half-yearly": 2, yearly: 1 };
      const annual = (Number(a.premium_amount) || 0) * (freqMap[a.premium_frequency] || 1);
      const term = Number(a.policy_term_years) || 10;
      const ret = Number(a.expected_return_percent) || 0;
      const val = ret > 0
        ? annual * ((Math.pow(1 + ret / 100, term) - 1) / (ret / 100))
        : annual * term;
      holdings.push({
        id: a.id, name: a.policy_name, assetClass: "insurance",
        value: val, invested: annual * term,
        country: "India", sector: "Insurance",
        instrument: "Insurance/ULIP",
      });
    }

    const totalValue = holdings.reduce((s, h) => s + h.value, 0);

    // ═══════════════════════════════════════════
    // 1️⃣  ASSET-CLASS RISK
    // ═══════════════════════════════════════════
    const assetClassBreakdown: Record<string, { value: number; pct: number; label: string }> = {};
    for (const h of holdings) {
      const prof = getProfile(h.assetClass);
      const key = prof.label;
      if (!assetClassBreakdown[key]) assetClassBreakdown[key] = { value: 0, pct: 0, label: key };
      assetClassBreakdown[key].value += h.value;
    }
    for (const k of Object.keys(assetClassBreakdown)) {
      assetClassBreakdown[k].pct = pct(assetClassBreakdown[k].value, totalValue);
    }

    const assetClassInsights: string[] = [];
    const sorted = Object.entries(assetClassBreakdown).sort((a, b) => b[1].pct - a[1].pct);
    if (sorted.length > 0) {
      const top = sorted[0];
      if (top[1].pct > 50) assetClassInsights.push(`Your portfolio is heavily concentrated in ${top[0]} (${top[1].pct}%).`);
    }
    const growthPct = (assetClassBreakdown["Stocks"]?.pct || 0) + (assetClassBreakdown["Crypto"]?.pct || 0) + (assetClassBreakdown["Startups"]?.pct || 0);
    const stablePct = (assetClassBreakdown["Fixed Income"]?.pct || 0) + (assetClassBreakdown["Insurance/ULIP"]?.pct || 0);
    if (growthPct > 60) assetClassInsights.push("Your portfolio is highly growth-oriented. Consider adding stable assets.");
    if (stablePct < 15) assetClassInsights.push("Low fixed-income allocation may increase overall volatility.");
    if ((assetClassBreakdown["Crypto"]?.pct || 0) > 15) assetClassInsights.push("High crypto exposure increases downside risk significantly.");

    // ═══════════════════════════════════════════
    // 2️⃣  VOLATILITY RISK
    // ═══════════════════════════════════════════
    let weightedVolatility = 0;
    for (const h of holdings) {
      const prof = getProfile(h.assetClass);
      const weight = totalValue > 0 ? h.value / totalValue : 0;
      weightedVolatility += prof.volatility * weight;
    }
    const estimatedMaxSwing = Math.round(weightedVolatility * 25); // rough annual max swing %
    const volatilityLevel = weightedVolatility > 0.65 ? "High" : weightedVolatility > 0.35 ? "Medium" : "Low";
    const volatilityInsights: string[] = [
      `Your portfolio may fluctuate ±${estimatedMaxSwing}% in a bad year.`,
      `Overall volatility risk level: ${volatilityLevel}.`,
    ];

    // ═══════════════════════════════════════════
    // 3️⃣  LIQUIDITY RISK
    // ═══════════════════════════════════════════
    let weightedLiquidity = 0;
    let illiquidValue = 0;
    for (const h of holdings) {
      const prof = getProfile(h.assetClass);
      const weight = totalValue > 0 ? h.value / totalValue : 0;
      weightedLiquidity += prof.liquidity * weight;
      if (prof.liquidity < 0.3) illiquidValue += h.value;
    }
    const illiquidPct = pct(illiquidValue, totalValue);
    const liquidityScore = Math.round(weightedLiquidity * 100);
    const liquidityInsights: string[] = [];
    if (illiquidPct > 40) liquidityInsights.push(`${illiquidPct}% of your wealth is illiquid. Emergency access may be limited.`);
    else if (illiquidPct > 20) liquidityInsights.push(`${illiquidPct}% of your portfolio has limited liquidity.`);
    else liquidityInsights.push("Your portfolio has good liquidity. Most assets can be accessed quickly.");
    liquidityInsights.push(`Liquidity score: ${liquidityScore}/100`);

    // ═══════════════════════════════════════════
    // 4️⃣  CONCENTRATION RISK
    // ═══════════════════════════════════════════
    const concentrationWarnings: string[] = [];
    for (const h of holdings) {
      const hPct = pct(h.value, totalValue);
      if (hPct > 30) {
        concentrationWarnings.push(`"${h.name}" represents ${hPct}% of your portfolio — high concentration risk.`);
      }
    }
    if (concentrationWarnings.length === 0 && holdings.length > 0) {
      concentrationWarnings.push("No single asset dominates your portfolio. Good diversification at individual level.");
    }

    // ═══════════════════════════════════════════
    // 5️⃣  COUNTRY EXPOSURE
    // ═══════════════════════════════════════════
    const countryMap: Record<string, number> = {};
    for (const h of holdings) {
      const c = h.country || "Unknown";
      countryMap[c] = (countryMap[c] || 0) + h.value;
    }
    const countryExposure: Record<string, number> = {};
    for (const [c, v] of Object.entries(countryMap)) countryExposure[c] = pct(v, totalValue);

    const countryInsights: string[] = [];
    const topCountry = Object.entries(countryExposure).sort((a, b) => b[1] - a[1])[0];
    if (topCountry && topCountry[1] > 70) {
      countryInsights.push(`Your portfolio is ${topCountry[1]}% dependent on ${topCountry[0]}'s economy.`);
      countryInsights.push("Adding international exposure can reduce country-specific risk.");
    }

    // ═══════════════════════════════════════════
    // 6️⃣  SECTOR EXPOSURE
    // ═══════════════════════════════════════════
    const sectorMap: Record<string, number> = {};
    for (const h of holdings) {
      const s = h.sector || "Unknown";
      sectorMap[s] = (sectorMap[s] || 0) + h.value;
    }
    const sectorExposure: Record<string, number> = {};
    for (const [s, v] of Object.entries(sectorMap)) sectorExposure[s] = pct(v, totalValue);

    const sectorInsights: string[] = [];
    const topSector = Object.entries(sectorExposure).sort((a, b) => b[1] - a[1])[0];
    if (topSector && topSector[1] > 35) {
      sectorInsights.push(`${topSector[0]} dominates your portfolio at ${topSector[1]}%.`);
      sectorInsights.push(`A slowdown in ${topSector[0]} could significantly impact overall returns.`);
    }

    // ═══════════════════════════════════════════
    // 7️⃣  INSTRUMENT EXPOSURE
    // ═══════════════════════════════════════════
    const instrMap: Record<string, number> = {};
    for (const h of holdings) {
      instrMap[h.instrument] = (instrMap[h.instrument] || 0) + h.value;
    }
    const instrumentExposure: Record<string, number> = {};
    for (const [i, v] of Object.entries(instrMap)) instrumentExposure[i] = pct(v, totalValue);

    const instrumentInsights: string[] = [];
    const stableInstr = (instrumentExposure["Fixed Deposit"] || 0) + (instrumentExposure["PPF"] || 0) + (instrumentExposure["Bonds"] || 0);
    if (stableInstr < 15) instrumentInsights.push("You are under-allocated to stable income instruments.");

    // ═══════════════════════════════════════════
    // 8️⃣  BETA (vs Market Benchmark)
    // ═══════════════════════════════════════════
    // Beta measures portfolio sensitivity to market movements
    // Market benchmark assumed: 60% stocks, 20% bonds, 10% gold, 10% cash
    const marketBeta = 1.0; // By definition
    const stockWeight = (assetClassBreakdown["Stocks"]?.pct || 0) / 100;
    const cryptoWeight = (assetClassBreakdown["Crypto"]?.pct || 0) / 100;
    const bondWeight = ((assetClassBreakdown["Fixed Income"]?.pct || 0) + (assetClassBreakdown["Insurance/ULIP"]?.pct || 0)) / 100;
    const goldWeight = (assetClassBreakdown["Gold"]?.pct || 0) / 100;
    
    // Estimated betas for each asset class vs market
    const portfolioBeta = (stockWeight * 1.0) + (cryptoWeight * 1.8) + (bondWeight * 0.2) + (goldWeight * 0.3) + 
                          ((assetClassBreakdown["Real Estate"]?.pct || 0) / 100 * 0.5) +
                          ((assetClassBreakdown["Startups"]?.pct || 0) / 100 * 2.0);
    
    const betaInsights: string[] = [];
    if (portfolioBeta > 1.3) betaInsights.push("Your portfolio is highly sensitive to market movements (high beta).");
    else if (portfolioBeta < 0.7) betaInsights.push("Your portfolio is defensive and less sensitive to market swings (low beta).");
    else betaInsights.push("Your portfolio moves roughly in line with the market (moderate beta).");

    // ═══════════════════════════════════════════
    // 9️⃣  SHARPE RATIO (Risk-Adjusted Returns)
    // ═══════════════════════════════════════════
    // Simplified calculation based on asset class expected returns
    const expectedReturns: Record<string, number> = {
      "Stocks": 12, "Crypto": 20, "Gold": 8, "Real Estate": 10,
      "Fixed Income": 6, "Mutual Funds": 10, "P2P Lending": 12,
      "Startups": 25, "Alternatives": 8, "Insurance/ULIP": 7, "Cash": 3
    };
    
    let portfolioExpectedReturn = 0;
    for (const [assetClass, data] of Object.entries(assetClassBreakdown)) {
      const weight = data.pct / 100;
      portfolioExpectedReturn += weight * (expectedReturns[assetClass] || 8);
    }
    
    const riskFreeRate = 6; // Assume 6% risk-free rate
    const portfolioStdDev = weightedVolatility * 20; // Convert to percentage
    const sharpeRatio = portfolioStdDev > 0 ? (portfolioExpectedReturn - riskFreeRate) / portfolioStdDev : 0;
    
    const sharpeInsights: string[] = [];
    if (sharpeRatio > 1.0) sharpeInsights.push("Excellent risk-adjusted returns (Sharpe > 1.0).");
    else if (sharpeRatio > 0.5) sharpeInsights.push("Good risk-adjusted returns (Sharpe > 0.5).");
    else sharpeInsights.push("Consider optimizing your portfolio for better risk-adjusted returns.");

    // ═══════════════════════════════════════════
    // 🔟  MAXIMUM DRAWDOWN (Worst-Case Scenario)
    // ═══════════════════════════════════════════
    // Estimated max drawdown based on asset class volatility
    const maxDrawdowns: Record<string, number> = {
      "Stocks": -40, "Crypto": -70, "Gold": -20, "Real Estate": -30,
      "Fixed Income": -5, "Mutual Funds": -35, "P2P Lending": -25,
      "Startups": -80, "Alternatives": -30, "Insurance/ULIP": -10, "Cash": 0
    };
    
    let portfolioMaxDrawdown = 0;
    for (const [assetClass, data] of Object.entries(assetClassBreakdown)) {
      const weight = data.pct / 100;
      portfolioMaxDrawdown += weight * (maxDrawdowns[assetClass] || -30);
    }
    
    const drawdownInsights: string[] = [
      `In a severe market crash, your portfolio could decline by up to ${Math.abs(portfolioMaxDrawdown).toFixed(1)}%.`,
      portfolioMaxDrawdown < -40 ? "High downside risk. Consider adding defensive assets." : "Moderate downside protection.",
    ];

    // ═══════════════════════════════════════════
    // 1️⃣1️⃣  CORRELATION MATRIX
    // ═══════════════════════════════════════════
    // Simplified correlation between major asset classes
    const correlationMatrix: Record<string, Record<string, number>> = {
      "Stocks": { "Stocks": 1.0, "Crypto": 0.4, "Gold": -0.1, "Fixed Income": -0.2, "Real Estate": 0.6 },
      "Crypto": { "Stocks": 0.4, "Crypto": 1.0, "Gold": 0.1, "Fixed Income": -0.1, "Real Estate": 0.2 },
      "Gold": { "Stocks": -0.1, "Crypto": 0.1, "Gold": 1.0, "Fixed Income": 0.2, "Real Estate": 0.0 },
      "Fixed Income": { "Stocks": -0.2, "Crypto": -0.1, "Gold": 0.2, "Fixed Income": 1.0, "Real Estate": -0.1 },
      "Real Estate": { "Stocks": 0.6, "Crypto": 0.2, "Gold": 0.0, "Fixed Income": -0.1, "Real Estate": 1.0 },
    };
    
    // Calculate portfolio correlation risk
    let avgCorrelation = 0;
    let correlationCount = 0;
    const presentClasses = Object.keys(assetClassBreakdown).filter(c => assetClassBreakdown[c].pct > 5);
    for (let i = 0; i < presentClasses.length; i++) {
      for (let j = i + 1; j < presentClasses.length; j++) {
        const c1 = presentClasses[i];
        const c2 = presentClasses[j];
        if (correlationMatrix[c1]?.[c2] !== undefined) {
          avgCorrelation += correlationMatrix[c1][c2];
          correlationCount++;
        }
      }
    }
    avgCorrelation = correlationCount > 0 ? avgCorrelation / correlationCount : 0;
    
    const correlationInsights: string[] = [];
    if (avgCorrelation > 0.5) correlationInsights.push("Your assets are highly correlated - they tend to move together.");
    else if (avgCorrelation < 0.2) correlationInsights.push("Good diversification - your assets have low correlation.");
    else correlationInsights.push("Moderate correlation between your assets.");

    // ═══════════════════════════════════════════
    // 1️⃣2️⃣  STRESS TEST SCENARIOS
    // ═══════════════════════════════════════════
    const stressTests = [
      {
        name: "Market Crash (-30%)",
        description: "Global stock market drops 30%",
        impact: (assetClassBreakdown["Stocks"]?.pct || 0) * -0.30 + 
                (assetClassBreakdown["Crypto"]?.pct || 0) * -0.50 +
                (assetClassBreakdown["Real Estate"]?.pct || 0) * -0.15 +
                (assetClassBreakdown["Mutual Funds"]?.pct || 0) * -0.25,
        impactAmount: totalValue * ((assetClassBreakdown["Stocks"]?.pct || 0) * -0.30 + 
                      (assetClassBreakdown["Crypto"]?.pct || 0) * -0.50 +
                      (assetClassBreakdown["Real Estate"]?.pct || 0) * -0.15 +
                      (assetClassBreakdown["Mutual Funds"]?.pct || 0) * -0.25) / 100,
      },
      {
        name: "Inflation Spike (+5%)",
        description: "Inflation rises to 10%",
        impact: (assetClassBreakdown["Fixed Income"]?.pct || 0) * -0.15 +
                (assetClassBreakdown["Gold"]?.pct || 0) * 0.20 +
                (assetClassBreakdown["Real Estate"]?.pct || 0) * 0.10,
        impactAmount: totalValue * ((assetClassBreakdown["Fixed Income"]?.pct || 0) * -0.15 +
                      (assetClassBreakdown["Gold"]?.pct || 0) * 0.20 +
                      (assetClassBreakdown["Real Estate"]?.pct || 0) * 0.10) / 100,
      },
      {
        name: "Tech Sector Crash (-40%)",
        description: "Technology sector drops 40%",
        impact: (sectorExposure["Technology"] || 0) * -0.40 +
                (assetClassBreakdown["Crypto"]?.pct || 0) * -0.30,
        impactAmount: totalValue * ((sectorExposure["Technology"] || 0) * -0.40 +
                      (assetClassBreakdown["Crypto"]?.pct || 0) * -0.30) / 100,
      },
      {
        name: "Currency Devaluation (-20%)",
        description: "Local currency weakens 20%",
        impact: (countryExposure["India"] || 0) * -0.10,
        impactAmount: totalValue * (countryExposure["India"] || 0) * -0.10 / 100,
      },
    ];

    // ═══════════════════════════════════════════
    // 🏆  OVERALL SCORES
    // ═══════════════════════════════════════════
    // Diversification score (0-100)
    const uniqueClasses = Object.keys(assetClassBreakdown).length;
    const uniqueCountries = Object.keys(countryExposure).length;
    const uniqueSectors = Object.keys(sectorExposure).length;
    // Herfindahl-based concentration
    const hhi = Object.values(assetClassBreakdown).reduce((s, c) => s + Math.pow(c.pct / 100, 2), 0);
    const diversificationScore = Math.min(100, Math.round(
      (1 - hhi) * 40 + Math.min(uniqueClasses, 7) / 7 * 30 + Math.min(uniqueCountries, 5) / 5 * 15 + Math.min(uniqueSectors, 8) / 8 * 15
    ));

    // Risk score (1-10)
    const riskScore = Math.min(10, Math.max(1, Math.round(
      weightedVolatility * 5 + (1 - weightedLiquidity) * 3 + hhi * 2
    )));

    const riskLevel = riskScore >= 7 ? "High" : riskScore >= 4 ? "Medium" : "Low";

    // Collect all warnings and suggestions
    const warnings = [
      ...assetClassInsights,
      ...volatilityInsights,
      ...liquidityInsights,
      ...concentrationWarnings,
      ...betaInsights,
      ...drawdownInsights,
    ].slice(0, 12);

    const suggestions: string[] = [];
    if (stablePct < 20) suggestions.push("Consider increasing fixed-income allocation to reduce volatility.");
    if (illiquidPct > 40) suggestions.push("Consider converting some illiquid assets to improve emergency access.");
    if (topCountry && topCountry[1] > 70) suggestions.push("Diversify geographically to reduce country-specific risk.");
    if (topSector && topSector[1] > 35) suggestions.push(`Reduce ${topSector[0]} concentration to avoid sector-specific risk.`);
    if (concentrationWarnings.length > 0 && holdings.length > 1) suggestions.push("Spread investments across more individual assets.");
    if (diversificationScore < 50) suggestions.push("Your diversification score is low. Add variety across asset classes.");
    if (portfolioBeta > 1.5) suggestions.push("Your portfolio is very aggressive. Consider adding low-beta assets for stability.");
    if (sharpeRatio < 0.5) suggestions.push("Optimize your portfolio for better risk-adjusted returns.");
    if (avgCorrelation > 0.6) suggestions.push("Your assets are highly correlated. Add uncorrelated assets for better diversification.");

    // ── Save to ai_reports table ──
    await supabase.from("ai_reports").upsert({
      user_id: uid,
      risk_score: riskLevel,
      diversification_score: diversificationScore,
      warnings,
      suggestions,
    }, { onConflict: "user_id" }).select();

    // Format response to match frontend expectations
    return new Response(JSON.stringify({
      totalValue: Math.round(totalValue),
      holdingsCount: holdings.length,
      
      // Overall scores
      overallRiskScore: riskScore,
      riskLevel,
      diversificationScore,
      suggestions,
      warnings,

      // Asset class breakdown
      assetClassRisk: {
        breakdown: Object.fromEntries(
          Object.entries(assetClassBreakdown).map(([k, v]) => [k, v.pct])
        ),
        insights: assetClassInsights.join(" "),
      },

      // Volatility
      volatilityRisk: {
        score: Math.round(weightedVolatility * 100) / 100,
        estimatedSwing: estimatedMaxSwing,
        level: volatilityLevel,
      },

      // Liquidity
      liquidityRisk: {
        score: liquidityScore,
        illiquidPercent: illiquidPct,
        warning: liquidityInsights.join(" "),
      },

      // Concentration
      concentrationRisk: {
        hasRisk: concentrationWarnings.length > 0 && !concentrationWarnings[0].includes("Good diversification"),
        topAsset: holdings.length > 0 ? holdings.sort((a, b) => b.value - a.value)[0].name : null,
        topAssetPercent: holdings.length > 0 ? pct(holdings.sort((a, b) => b.value - a.value)[0].value, totalValue) : 0,
      },

      // Advanced metrics
      beta: {
        value: Math.round(portfolioBeta * 100) / 100,
        insights: betaInsights.join(" "),
      },
      
      sharpeRatio: {
        value: Math.round(sharpeRatio * 100) / 100,
        expectedReturn: Math.round(portfolioExpectedReturn * 10) / 10,
        insights: sharpeInsights.join(" "),
      },
      
      maxDrawdown: {
        value: Math.round(portfolioMaxDrawdown * 10) / 10,
        insights: drawdownInsights.join(" "),
      },
      
      correlation: {
        avgCorrelation: Math.round(avgCorrelation * 100) / 100,
        matrix: correlationMatrix,
        insights: correlationInsights.join(" "),
      },
      
      stressTests,

      // Geographic & sector exposure
      countryExposure,
      sectorExposure,
      instrumentExposure,
      
      // Country insights
      countryInsights: countryInsights.join(" "),
      sectorInsights: sectorInsights.join(" "),
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

  } catch (e) {
    console.error("risk-analysis error:", e);
    return new Response(JSON.stringify({ error: e.message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
