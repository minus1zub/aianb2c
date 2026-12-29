export default {
  base: "./",
  build: {
    rollupOptions: {
      input: {
        main: "index.html",
        ticket: "ticket.html",
        notFound: "404.html",
      },
    },
  },
  optimizeDeps: {
    noDiscovery: true,
    include: ["gsap", "three"],
  },
};
