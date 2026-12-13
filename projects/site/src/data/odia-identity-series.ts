// One ordered sequence for Explore, the series hub and essay reading paths.
export const odiaIdentitySeries = {
  "title": "Odia Identity",
  "route": "/stories/odia-identity/",
  "description": "Three essays on carrying culture into everyday life, taking initiative and learning together.",
  "intro": "These three essays move from carrying culture into everyday life, to taking initiative, to creating a place where people can learn together."
};

export const odiaIdentityArticles = [
  {
    "slug": "odia-cultural-identity",
    "image": "/images/stories/odia-identity-passing-on-culture.webp",
    "title": "Odia Cultural Identity and Pride",
    "description": "Know, use and pass on our language and living traditions."
  },
  {
    "slug": "rise-children-of-utkal",
    "image": "/images/stories/rise-practical-beginning-v2.png",
    "title": "Rise, Children of Utkal — ଉଠରେ ଉଠରେ ଉତ୍କଳ ସନ୍ତାନ",
    "description": "Turn encouragement into action using what we know, have and can do together."
  },
  {
    "slug": "a-place-to-learn-together",
    "image": "/images/stories/learn-neighbourhood-room-v2.png",
    "title": "A Place to Learn Together — ଆସନ୍ତୁ ଏକାଠି ଶିଖିବା",
    "description": "Give shared learning a regular place, willing people and a next meeting."
  }
].map(article => ({...article, href: `/stories/${article.slug}/`}));
