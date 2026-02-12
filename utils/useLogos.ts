import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

interface Logo {
  id: number;
  Symbol: string;
  company_name: string | null;
  domain: string | null;
  LogoURL: string;
  created_at: string;
  updated_at: string;
}

export function useLogos() {
  const [logos, setLogos] = useState<Logo[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchLogos();
  }, []);

  const fetchLogos = async () => {
    try {
      const { data, error } = await supabase
        .from("logos")
        .select("*")
        .order("Symbol", { ascending: true });

      if (error) throw error;
      setLogos(data || []);
    } catch (error) {
      console.error("Error fetching logos:", error);
    } finally {
      setLoading(false);
    }
  };

  const getLogoUrl = (symbol: string): string | null => {
    const logo = logos.find(logo => 
      logo.Symbol.toLowerCase() === symbol.toLowerCase()
    );
    return logo?.LogoURL || null;
  };

  const getCompanyInfo = (symbol: string) => {
    const logo = logos.find(logo => 
      logo.Symbol.toLowerCase() === symbol.toLowerCase()
    );
    return {
      logoUrl: logo?.LogoURL || null,
      companyName: logo?.company_name || null,
      domain: logo?.domain || null,
    };
  };

  return {
    logos,
    loading,
    getLogoUrl,
    getCompanyInfo,
    refetch: fetchLogos,
  };
}
