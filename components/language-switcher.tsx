"use client"

import React, { useState } from "react"
import { useLanguage } from "../contexts/language-context"

export default function LanguageSwitcher() {
  const { locale, setLocale, languages } = useLanguage()
  const [open, setOpen] = useState(false)

  const toggle = () => setOpen((v) => !v)

  return (
    <div style={{ position: "relative" }}>
      <button onClick={toggle} aria-expanded={open} aria-haspopup="listbox">
        {locale.toUpperCase()}
      </button>

      {open && (
        <ul
          role="listbox"
          style={{
            position: "absolute",
            right: 0,
            marginTop: 8,
            background: "white",
            border: "1px solid #ddd",
            padding: 8,
            listStyle: "none",
            boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
            zIndex: 9999,
          }}
        >
          {languages.map((l) => (
            <li key={l} style={{ margin: 0 }}>
              <button
                onClick={() => {
                  setLocale(l as any)
                  console.log("Language changed to", l)
                  setOpen(false)
                }}
                style={{
                  display: "block",
                  width: "100%",
                  padding: "6px 10px",
                  background: "transparent",
                  border: "none",
                  textAlign: "left",
                }}
              >
                {l.toUpperCase()}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
