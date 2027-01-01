import { useEffect, useState } from "react";

import {
  STOCK_FLAGS,
  watchFlags,
  type CarFlags,
} from "@/features/driving/flags";

/** @returns flags from `car-flags.json`, updated while the page is open */
export const useCarFlags = (): CarFlags => {
  const [flags, setFlags] = useState(STOCK_FLAGS);
  useEffect(() => watchFlags(setFlags), []);
  return flags;
};
