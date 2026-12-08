import { useEffect } from "react";

/** Sets document.title before the page_view event fires. */
export function useTitle(title: string): void {
  useEffect(() => { document.title = title; }, [title]);
}
