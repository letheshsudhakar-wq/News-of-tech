"use client";
import { createContext, useContext } from "react";
import { demo, type Edition } from "@/lib/integration/api";
const Provider = createContext<Edition | null>(null);
export function useEdition() {
  const data = useContext(Provider);
  if (!data) throw Error("Missing edition");
  return data;
}
export function EditionProvider({
  data,
  children,
}: {
  data: Edition;
  children: React.ReactNode;
}) {
  return (
    <Provider.Provider value={data}>
      {!demo && (
        <div
          className="border-b border-divider/50 bg-paper-secondary/45 px-4 py-1.5 text-center text-xs"
          role="status"
        >
          {data.problem ||
            (data.fallback
              ? "Previous or unavailable edition · Check publication dates"
              : "Edition updated " + data.generated)}{" "}
          <button
            className="underline cursor-pointer"
            onClick={() => location.reload()}
          >
            Refresh
          </button>
        </div>
      )}
      {children}
    </Provider.Provider>
  );
}
