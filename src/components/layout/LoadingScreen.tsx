import { motion } from "framer-motion";

export const LoadingScreen = () => (
  <div className="fixed inset-0 z-[999] flex flex-col items-center justify-center bg-[hsl(var(--background))]">
    {/* Aurora Violet ambient background */}
    <div className="absolute inset-0 pointer-events-none">
      <div className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full bg-[hsl(262_83%_58%/0.06)] blur-[100px]" />
      <div className="absolute bottom-1/4 right-1/4 w-64 h-64 rounded-full bg-[hsl(25_95%_55%/0.05)] blur-[80px]" />
    </div>

    <div className="relative flex flex-col items-center gap-10">
      {/* Logo mark */}
      <div className="relative">
        {/* Rotating rings */}
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 4, repeat: Infinity, ease: "linear" }}
          className="absolute -inset-6 rounded-full border border-dashed"
          style={{ borderColor: "hsla(239,84%,67%,0.2)" }}
        />
        <motion.div
          animate={{ rotate: -360 }}
          transition={{ duration: 7, repeat: Infinity, ease: "linear" }}
          className="absolute -inset-10 rounded-full border"
          style={{ borderColor: "hsla(187,92%,55%,0.1)", borderStyle: "dotted" }}
        />
        {/* Core */}
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.6, ease: [0.16,1,0.3,1] }}
          className="relative h-16 w-16 rounded-2xl border flex items-center justify-center"
          style={{
            background: "hsl(var(--card))",
            borderColor: "hsl(var(--border))",
            boxShadow: "var(--shadow-elegant)",
          }}
        >
          <motion.div
            animate={{ scale: [1, 1.3, 1], opacity: [0.4, 0.8, 0.4] }}
            transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
            className="absolute inset-3 rounded-xl"
            style={{ background: "var(--gradient-primary)" }}
          />
          <span
            className="relative text-[13px] font-black tracking-tight text-[hsl(var(--primary))] z-10"
          >
            UMS
          </span>
        </motion.div>
      </div>

      {/* Label + scan bar */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25, duration: 0.5 }}
        className="flex flex-col items-center gap-4"
      >
        <p className="text-[10px] font-black tracking-[0.4em] uppercase text-[hsl(var(--muted-foreground))]">
          Initializing SMART UMS
        </p>
        {/* Progress scan */}
        <div className="h-px w-40 bg-[hsl(var(--border))] rounded-full overflow-hidden">
          <motion.div
            className="h-full rounded-full"
            style={{ background: "var(--gradient-primary)" }}
            initial={{ x: "-100%" }}
            animate={{ x: "200%" }}
            transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
          />
        </div>
        {/* Dots */}
        <div className="flex gap-1.5">
          {[0,1,2].map((i) => (
            <motion.div
              key={i}
              className="h-1 w-1 rounded-full"
              style={{ background: "hsl(var(--primary))" }}
              animate={{ opacity: [0.2, 1, 0.2] }}
              transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2 }}
            />
          ))}
        </div>
      </motion.div>
    </div>
  </div>
);
