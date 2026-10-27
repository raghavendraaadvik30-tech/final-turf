import Home_Header from "@/features/public/components/Home_Header";
import Home_Hero from "@/features/public/components/Home_Hero";
import Home_Image from "@/features/public/components/Home_Image";
//import Home_Fav from "@/features/public/components/Home_Fav";
import Home_Steps from "@/features/public/components/Home_Steps";
import Home_Review from "@/features/public/components/Home_Review";


import Home_Footer from "@/features/public/components/Home_Footer";


//import { getFeaturedVenues } from "@/features/public/api/publicApi";

export default async function HomePage() {
  //const venues = await getFeaturedVenues();

  return (
    <main className="home-page">
      <Home_Header />
      <Home_Hero />
      <Home_Image />
      {/* <Home_Fav venues={venues} /> */}
      <Home_Steps />
      <Home_Review />
     
      <Home_Footer />
    </main>
  );
}