import React from "react";

interface LogoProps {
  className?: string;
  width?: number | string;
  height?: number | string;
}

export default function Logo({ className = "", width = "100%", height = "auto" }: LogoProps) {
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 240 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`select-none ${className}`}
    >
      <defs>
        {/* Continuously shifting 3D ribbon gradient mimicking the logo */}
        <linearGradient id="memorg-infinity-grad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#0b2c75" />
          <stop offset="25%" stopColor="#005ec4" />
          <stop offset="45%" stopColor="#0072f5" />
          <stop offset="55%" stopColor="#3b82f6" />
          <stop offset="75%" stopColor="#7c3aed" />
          <stop offset="100%" stopColor="#a855f7" />
        </linearGradient>

        {/* Soft shadow to give 3D depth to the infinity loop */}
        <filter id="logo-depth" x="-10%" y="-10%" width="120%" height="120%">
          <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#000000" floodOpacity="0.4" />
        </filter>
      </defs>

      {/* Infinity Symbol Ribbon */}
      <path
        d="M 120 50 C 145 20, 205 20, 205 50 C 205 80, 145 80, 120 50 C 95 20, 35 20, 35 50 C 35 80, 95 80, 120 50 Z"
        stroke="url(#memorg-infinity-grad)"
        strokeWidth="28"
        strokeLinecap="round"
        strokeLinejoin="round"
        filter="url(#logo-depth)"
      />

      {/* 
        Masking outline text: 
        Renders a thick outline matching the background color to mask out 
        the intersection lines of the infinity loops behind the text.
      */}
      <text
        x="120"
        y="58"
        textAnchor="middle"
        dominantBaseline="middle"
        fill="#050508" /* Matches --bg-primary background color */
        stroke="#050508"
        strokeWidth="12"
        strokeLinejoin="round"
        fontSize="29"
        fontWeight="800"
        letterSpacing="-0.03em"
        fontFamily="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
      >
        Memorg
      </text>

      {/* 
        Foreground text:
        The crisp white text layered precisely on top.
      */}
      <text
        x="120"
        y="58"
        textAnchor="middle"
        dominantBaseline="middle"
        fill="#ffffff"
        fontSize="29"
        fontWeight="800"
        letterSpacing="-0.03em"
        fontFamily="system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
      >
        Memorg
      </text>
    </svg>
  );
}
