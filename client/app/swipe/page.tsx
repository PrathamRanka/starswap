"use client";

import { useAuth } from "@/hooks/useAuth";
import { useEffect, useState } from "react";
import { repositoryApi } from "@/services/repository";
import { swipeApi } from "@/services/swipe";
import { FeedItem } from "@/types/api";
import { Carousel_002 } from "@/components/ui/skiper-ui/swipe";
import { motion, AnimatePresence } from "framer-motion";

export default function SwipePage() {
  const { user, isLoading: authLoading } = useAuth();
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [cursor, setCursor] = useState<string | null>(null);
  const [language, setLanguage] = useState("");
  const [minStars, setMinStars] = useState("0");
  const [sort, setSort] = useState<"trending" | "popular" | "recent">("trending");
  const [toast, setToast] = useState<{ message: string; id: number } | null>(null);

  const showToast = (message: string) => {
    const id = Date.now();
    setToast({ message, id });
    setTimeout(() => {
      setToast(current => current?.id === id ? null : current);
    }, 3000);
  };

  const fetchFeed = async (currentCursor: string | null = null) => {
    if (loadingMore || !currentCursor) return;
    setLoadingMore(true);
    try {
      const result = await repositoryApi.getFeed(currentCursor || undefined, 10, { language, minStars: Number(minStars), sort });
      if (result.success) {
        setFeed(current => currentCursor ? [...current, ...result.data] : result.data);
        setCursor(result.meta?.nextCursor || null);
      }
    } catch (err) {
      console.error("Failed to fetch feed", err);
    } finally {
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    if (!user) return;

    let cancelled = false;
    const loadFeed = async () => {
      try {
        const result = await repositoryApi.getFeed(undefined, 10, { language, minStars: Number(minStars), sort });
        if (!cancelled && result.success) {
          setFeed(result.data);
          setCursor(result.meta?.nextCursor || null);
        }
      } catch (err) {
        console.error("Failed to fetch feed", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    const timer = setTimeout(() => { void loadFeed(); }, 250);
    return () => {
      clearTimeout(timer);
      cancelled = true;
    };
  }, [user, language, minStars, sort]);

  const handleSwipeLeft = async (repo: FeedItem) => {
    const result = await swipeApi.submitSwipe(repo.id, 'SKIP');
    if (!result.success) showToast(result.error.message || 'Could not skip this repository.');
  };

  const handleSwipeRight = async (repo: FeedItem) => {
    const result = await swipeApi.submitSwipe(repo.id, 'STAR');
    showToast(result.success
      ? `Star queued for ${repo.name}. GitHub sync will finish shortly.`
      : result.error.message || 'Could not star this repository.');
  };

  if (authLoading || (user && loading)) {
    return (
      <div className="min-h-screen w-full bg-black flex items-center justify-center">
        <div className="w-8 h-8 border-t-2 border-white/50 rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen w-full bg-black flex flex-col items-center justify-center text-white">
        <h2 className="text-2xl font-bold mb-4">You need to sign in</h2>
        <p className="text-white/50 mb-8">Sign in with GitHub to start swiping.</p>
        <a href="/api/auth/github" className="px-6 py-3 bg-white text-black font-semibold rounded-full hover:bg-white/90 transition-all">
          Sign In with GitHub
        </a>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-black/95 flex flex-col items-center justify-center overflow-hidden relative">
        <div className="absolute inset-0 z-0 bg-[radial-gradient(ellipse_at_top,var(--tw-gradient-stops))] from-gray-900 via-black to-black"></div>
        
        <div className="z-10 w-full max-w-md px-4 flex flex-col items-center">
           <div className="mb-5 grid w-full grid-cols-3 gap-2 text-xs">
             <label className="flex flex-col gap-1 text-white/50">
               Language
               <input value={language} onChange={event => setLanguage(event.target.value)} placeholder="Any" maxLength={40} className="rounded-lg border border-white/10 bg-white/5 px-2 py-2 text-white outline-none focus:border-white/30" />
             </label>
             <label className="flex flex-col gap-1 text-white/50">
               Min stars
               <input type="number" min="0" max="10000000" value={minStars} onChange={event => setMinStars(event.target.value)} className="rounded-lg border border-white/10 bg-white/5 px-2 py-2 text-white outline-none focus:border-white/30" />
             </label>
             <label className="flex flex-col gap-1 text-white/50">
               Sort
               <select value={sort} onChange={event => setSort(event.target.value as "trending" | "popular" | "recent")} className="rounded-lg border border-white/10 bg-[#111] px-2 py-2 text-white outline-none focus:border-white/30">
                 <option value="trending">Trending</option>
                 <option value="popular">Most stars</option>
                 <option value="recent">Newest</option>
               </select>
             </label>
           </div>
           <h1 className="text-white/50 text-sm font-semibold tracking-widest uppercase mb-8 text-center flex flex-col gap-2">
              <span>Discover Open Source</span>
              <span className="text-xs font-normal text-white/30 lowercase bg-white/5 px-4 py-1.5 rounded-full border border-white/10 w-fit self-center">
                 swipe right to star, left to skip
              </span>
           </h1>
           
           {feed.length > 0 ? (
             <Carousel_002
               key={feed.map((item) => item.id).join(":")}
               feed={feed} 
               onSwipeLeft={handleSwipeLeft} 
               onSwipeRight={handleSwipeRight} 
               onReachEnd={() => {
                  if (cursor && !loadingMore) void fetchFeed(cursor);
               }}
             />
           ) : (
             <div className="text-white/50 text-center py-20 border border-dashed border-white/10 rounded-3xl w-full bg-white/5">
                No more repositories to discover right now.<br/>Check back later!
             </div>
           )}

           {/* Custom Toast Notification */}
           <AnimatePresence>
             {toast && (
               <motion.div 
                 key={toast.id}
                 initial={{ opacity: 0, y: 50, scale: 0.9 }}
                 animate={{ opacity: 1, y: 0, scale: 1 }}
                 exit={{ opacity: 0, y: 20, scale: 0.9 }}
                 className="fixed bottom-10 bg-[#111] border border-yellow-400/30 text-white text-sm px-6 py-3 rounded-full shadow-[0_0_20px_rgba(250,204,21,0.2)] z-50 flex items-center gap-2 font-medium"
               >
                 {toast.message}
               </motion.div>
             )}
           </AnimatePresence>
        </div>
    </div>
  );
}
