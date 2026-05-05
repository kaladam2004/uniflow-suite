import { motion } from "framer-motion";

export const LoadingScreen = () => {
  return (
    <div className="fixed inset-0 z-[999] flex flex-col items-center justify-center ng-aurora-bg">
      <div className="relative">
        {/* Futuristic outer rings */}
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
          className="absolute -inset-8 border-[2px] border-dashed border-[hsl(var(--ng-indigo)/0.3)] rounded-full"
        />
        <motion.div
          animate={{ rotate: -360 }}
          transition={{ duration: 5, repeat: Infinity, ease: "linear" }}
          className="absolute -inset-12 border-[1px] border-dotted border-[hsl(var(--ng-cyan)/0.2)] rounded-full"
        />
        
        {/* Core logo animation */}
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.5 }}
          className="relative h-20 w-20 flex items-center justify-center bg-white dark:bg-slate-900 rounded-[24px] shadow-2xl border border-white/20 ng-glass"
        >
          <motion.div
            animate={{ 
              scale: [1, 1.2, 1],
              opacity: [0.5, 1, 0.5]
            }}
            transition={{ duration: 2, repeat: Infinity }}
            className="h-8 w-8 bg-gradient-to-br from-[hsl(var(--ng-indigo))] to-[hsl(var(--ng-cyan))] rounded-full blur-sm"
          />
          <div className="absolute inset-0 flex items-center justify-center text-xl font-black ng-text-gradient">
            UMS
          </div>
        </motion.div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="mt-12 text-center"
      >
        <p className="text-sm font-bold tracking-[0.2em] text-[hsl(var(--ng-indigo))] uppercase">
          Initializing System
        </p>
        <div className="mt-4 flex gap-1 justify-center">
          {[0, 1, 2].map((i) => (
            <motion.div
              key={i}
              animate={{ opacity: [0.3, 1, 0.3] }}
              transition={{ duration: 1, repeat: Infinity, delay: i * 0.2 }}
              className="h-1.5 w-1.5 rounded-full bg-[hsl(var(--ng-indigo))]"
            />
          ))}
        </div>
      </motion.div>
    </div>
  );
};
