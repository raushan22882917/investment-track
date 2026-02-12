import React, { useState, useEffect } from "react";
import { View, Image, Text, ActivityIndicator } from "react-native";
import { useAssetImages } from "@/utils/useAssetImages";

interface AssetImageProps {
  symbol: string;
  name: string;
  size?: number;
  showFallback?: boolean;
  style?: any;
}

export function AssetImage({ symbol, name, size = 40, showFallback = true, style }: AssetImageProps) {
  const { getImageUrl } = useAssetImages();
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    loadImage();
  }, [symbol]);

  const loadImage = async () => {
    if (!symbol) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(false);
      
      const url = await getImageUrl(symbol);
      setImageUrl(url);
    } catch (err) {
      console.error("Error loading image:", err);
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  // Generate fallback text (first 2-3 letters)
  const getFallbackText = () => {
    if (name) {
      const words = name.split(" ");
      if (words.length >= 2) {
        return (words[0][0] + words[1][0]).toUpperCase();
      }
      return name.substring(0, 2).toUpperCase();
    }
    return symbol.substring(0, 2).toUpperCase();
  };

  // Get background color based on symbol
  const getBackgroundColor = () => {
    const colors = [
      "#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6",
      "#06b6d4", "#84cc16", "#f97316", "#ec4899", "#6366f1"
    ];
    const index = symbol.charCodeAt(0) % colors.length;
    return colors[index];
  };

  if (loading) {
    return (
      <View
        style={[
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: "#f3f4f6",
            justifyContent: "center",
            alignItems: "center",
          },
          style,
        ]}
      >
        <ActivityIndicator size="small" color="#6b7280" />
      </View>
    );
  }

  if (error || !imageUrl) {
    if (!showFallback) {
      return null;
    }

    return (
      <View
        style={[
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: getBackgroundColor(),
            justifyContent: "center",
            alignItems: "center",
          },
          style,
        ]}
      >
        <Text
          style={{
            fontSize: size / 2.5,
            fontWeight: "bold",
            color: "#ffffff",
          }}
        >
          {getFallbackText()}
        </Text>
      </View>
    );
  }

  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          overflow: "hidden",
          backgroundColor: "#f3f4f6",
        },
        style,
      ]}
    >
      <Image
        source={{ uri: imageUrl }}
        style={{
          width: size,
          height: size,
          resizeMode: "cover",
        }}
        onError={() => {
          setError(true);
          setLoading(false);
        }}
        onLoad={() => {
          setLoading(false);
        }}
      />
    </View>
  );
}
