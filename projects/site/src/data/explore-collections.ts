import culture from './cultural-book.json';
import dongria from './dongariya-book.json';
import dongriaReading from './dongria-book-reading.json';
import kotpad from './mirgan-kotpad-book.json';
import dhaga from '../../../odia-dhaga/collection.json';
import sounds from '../../../../kb/research/culture/sounds-website.json';
import pioneers from '../../../../kb/research/pioneers/series.json';
import features from '../../../../kb/research/stories/independent-features/collection.json';
import {allowsPage} from './edition';

interface CollectionLink {href: string; title: string}
interface Book extends CollectionLink {
  description: string;
  edition?: string;
  cover: {src: string; width: number; height: number; alt: string};
  credit?: {text: string; source?: string; license: string; licenseUrl: string};
  related?: CollectionLink;
}
interface Series {title: string; description: string; href?: string; links?: CollectionLink[]}
const dongriaCover=dongriaReading.cover[0];

// Titles and cover mappings follow the existing Books collection. These are
// navigation summaries, not new articles or a separate publication inventory.
export const exploreBooks: Book[] = [
  {href:culture.route,title:culture.title,description:'A cultural companion across Odisha’s landscapes, languages, faiths, literature, performance, crafts, food and everyday lives.',cover:culture.cover},
  {href:'/stories/dongria/book/',title:dongria.title,description:'Beginning with a shawl, this book follows the people, food, cloth, learning and songs of Niyamgiri.',cover:{...dongriaCover,alt:dongriaReading.cover_alt},credit:{text:`Cover photograph: ${dongriaReading.cover_credit.creator}.`,source:dongriaReading.cover_credit.source_url,license:dongriaReading.cover_credit.licence,licenseUrl:dongriaReading.cover_credit.licence_url}},
  {href:'/stories/kotpad/book/',title:kotpad.title,description:'Follow the work behind Kotpad cloth, from making colour and sharing earnings to learning and the working year.',cover:kotpad.cover},
  {href:'/cinema/',title:'Odia Cinema: A Living Screen',description:'A connected journey through Odia cinema, literature, songs, radio and television.',cover:{src:'/assets/cinema/a-living-screen-cover-20261027.jpg',width:800,height:1199,alt:'Odia Cinema: A Living Screen, with a symbolic household scene on the front cover'}},
  {href:'/dhaga/',title:`${dhaga.cover.title_english} — ${dhaga.cover.title_odia}`,description:'Odia sayings carry images, humour and ways of judging everyday life.',cover:{src:'/dhaga/'+dhaga.cover.src.replace(/\.png$/,'.webp'),width:640,height:Math.round(dhaga.cover.height*640/dhaga.cover.width),alt:dhaga.cover.alt},credit:{text:'Cover illustration: Project Odisha.',license:'CC BY-SA 4.0',licenseUrl:'https://creativecommons.org/licenses/by-sa/4.0/'},related:{href:'/stories/odia-dhaga/',title:'The Poetry We Speak: Why Odia Dhaga Matter'}},
  {href:'/books/cuttack-chronicles/',title:'Cuttack Chronicles',description:'Twelve connected chapters follow the people and relationships that made Cuttack.',edition:'Review edition',cover:{src:'/assets/cuttack-chronicles/cover.svg',width:600,height:900,alt:'Cuttack Chronicles, a typographic book cover'}},
].filter(book=>allowsPage(book.href));

// The Identity sequence has no separate hub: expose the three existing essays
// in the same order as OdiaConnectedReading rather than inventing a new route.
export const exploreSeries: Series[] = [
  {title:'Odia identity',description:'Three essays on carrying culture into everyday life, taking initiative and learning together.',links:[
    {href:'/stories/odia-cultural-identity/',title:'Odia Cultural Identity and Pride'},
    {href:'/stories/rise-children-of-utkal/',title:'Rise, Children of Utkal — ଉଠରେ ଉଠରେ ଉତ୍କଳ ସନ୍ତାନ'},
    {href:'/stories/a-place-to-learn-together/',title:'A Place to Learn Together — ଆସନ୍ତୁ ଏକାଠି ଶିଖିବା'},
  ]},
  {href:'/sounds-of-odisha/',title:sounds.title,description:sounds.lead},
  {href:'/stories/the-year-that-feeds-us/',title:'The Year That Feeds Us',description:'Stories of cultivation, food, seasonal observances and the people who carry them forward.'},
  {href:'/culture/osha/',title:'Osha, stories & the food year',description:'Explore Odisha’s osha, brata and parba through their stories, seasons, household practices and food.'},
  {href:pioneers.route,title:pioneers.title,description:pioneers.description},
  {href:'/stories/odisha/',title:features.title,description:features.description},
].filter(series=>series.href?allowsPage(series.href):series.links?.every(link=>allowsPage(link.href)));

export const exploreReadingCollections: CollectionLink[] = [
  {href:'/reading-room/',title:'The Odisha reading room'},
  {href:'/characters/',title:'Character worlds'},
  {href:'/textiles/',title:'Woven in Odisha'},
  {href:'/crafts/',title:'Made by hand in Odisha'},
].filter(link=>allowsPage(link.href));
