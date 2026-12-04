import * as React from "react"

import { cn } from "@/lib/utils"
import { CLASSE_CHAMP } from "./classe-champ"
import { SaisieDate } from "./saisie-date"

// Dates, heures et mois : saisie à la française quelle que soit la langue du navigateur (voir saisie-date.jsx).
const TYPES_DATE = new Set(["date", "time", "month"])

const Input = React.forwardRef(({ className, type, ...props }, ref) => {
  if (TYPES_DATE.has(type)) return <SaisieDate ref={ref} type={type} className={className} {...props} />
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(CLASSE_CHAMP, className)}
      ref={ref}
      {...props}
    />
  );
})

Input.displayName = "Input"

export { Input }
