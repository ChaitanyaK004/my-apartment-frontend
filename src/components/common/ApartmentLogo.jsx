import React from "react";
import appLogo from "../../assets/logo.png";

export default function ApartmentLogo({ size = 44, className = "", showText = false, textLayout = "horizontal" }) {
  const img = (
    <img
      src={appLogo}
      alt="My Apartment"
      width={size}
      height={size}
      className={`apartment-logo-img ${className}`}
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.22),
        objectFit: "cover",
        filter: "drop-shadow(0 0 10px rgba(56, 189, 248, 0.45))",
        display: "inline-block",
        verticalAlign: "middle",
      }}
    />
  );

  if (!showText) {
    return img;
  }

  return (
    <div className={`apartment-brand-block ${textLayout === "vertical" ? "layout-vertical" : "layout-horizontal"}`}>
      {img}
      <div className="apartment-brand-text">
        <span className="brand-title">
          My <b className="brand-accent">Apartment</b>
        </span>
        <small className="brand-tagline">Live • Connect • Belong</small>
      </div>
    </div>
  );
}
