"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";

type FloatingActionMenuProps = {
  trigger: React.ReactNode;
  options: {
    label: string;
    onClick: () => void;
    Icon?: React.ReactNode;
    className?: string;
    iconClassName?: string;
  }[];
  className?: string;
};

const FloatingActionMenu = ({
  trigger,
  options,
  className,
}: FloatingActionMenuProps) => {
  const [isOpen, setIsOpen] = useState(false);

  const toggleMenu = () => {
    setIsOpen(!isOpen);
  };

  return (
    <div className={cn("relative", className)}>
      <button onClick={toggleMenu} className="relative z-10">
        {trigger}
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 z-40 bg-black/20 backdrop-blur-sm"
            />

            {/* Menu */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: -6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: -6 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              style={{ transformOrigin: "top right" }}
              className="absolute right-0 top-full z-50 mt-3 min-w-[220px] overflow-hidden rounded-2xl border border-border/40 bg-card/95 p-2 shadow-2xl backdrop-blur-xl"
            >
              {options.map((option) => (
                <button
                  key={option.label}
                  onClick={() => {
                    option.onClick();
                    setIsOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-accent/60 active:bg-accent/80",
                    option.className,
                  )}
                >
                  {option.Icon && (
                    <span
                      className={cn(
                        "flex h-8 w-8 items-center justify-center rounded-lg bg-muted/60 text-muted-foreground",
                        option.iconClassName,
                      )}
                    >
                      {option.Icon}
                    </span>
                  )}
                  {option.label}
                </button>
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>

    </div>
  );
};

export default FloatingActionMenu;
