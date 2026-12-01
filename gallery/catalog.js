'use strict';

researchGallery.themes = [
  {
    "id": "grasping",
    "since": 2021,
    "name": "Grasping",
    "featured": "anygrasp",
    "selected": [
      "anygrasp",
      "transcg"
    ],
    "other": [
      "handover",
      "reactive",
      "graspness"
    ]
  },
  {
    "id": "data",
    "since": 2024,
    "name": "Scalable Data",
    "featured": "airexo",
    "selected": [
      "ved",
      "airexo2",
      "oxe",
      "airexo",
      "rh20t"
    ],
    "other": [
      "lidea",
      "s2i"
    ]
  },
  {
    "id": "policy",
    "since": 2024,
    "name": "Manipulation Policy",
    "featured": "histrise",
    "selected": [
      "histrise",
      "cage",
      "rise"
    ],
    "other": [
      "flexwam",
      "hint",
      "chronoflow",
      "x-imitator",
      "kdil",
      "sime",
      "dense",
      "mba"
    ]
  },
  {
    "id": "physical",
    "since": 2025,
    "name": "Physical Interaction",
    "featured": "forcepolicy",
    "selected": [
      "fp2",
      "mate",
      "forcepolicy",
      "foar"
    ],
    "other": []
  },
  {
    "id": "dexterity",
    "since": 2025,
    "name": "Human Dexterity",
    "featured": "anydexrt",
    "selected": [
      "anydexrt",
      "dqrise"
    ],
    "other": [
      "anydexgrasp"
    ]
  }
];

// Publications follow the order of the homepage, including ties within a year.
researchGallery.previews = {
  "flexwam": {
    "name": "FlexWAM",
    "teaser": "../images/research/flexwam.jpg"
  },
  "fp2": {
    "name": "FP2",
    "media": "media/fp2.mp4"
  },
  "ved": {
    "name": "VED",
    "media": "media/ved.mp4"
  },
  "hint": {
    "name": "HINT",
    "teaser": "../images/research/hint.jpg"
  },
  "mate": {
    "name": "MATE",
    "media": "media/mate.mp4"
  },
  "anydexrt": {
    "name": "AnyDexRT",
    "media": "media/anydexrt.mp4"
  },
  "forcepolicy": {
    "name": "Force Policy",
    "media": "media/forcepolicy.mp4"
  },
  "chronoflow": {
    "name": "ChronoFlow Policy",
    "teaser": "../images/research/chronoflow.jpg"
  },
  "lidea": {
    "name": "LIDEA",
    "teaser": "../images/research/lidea.jpg"
  },
  "x-imitator": {
    "name": "X-Imitator",
    "teaser": "../images/research/X-Imitator.png"
  },
  "histrise": {
    "name": "HistRISE",
    "media": "media/histrise.mp4"
  },
  "dqrise": {
    "name": "DQ-RISE",
    "media": "media/dqrise.mp4"
  },
  "anydexgrasp": {
    "name": "AnyDexGrasp",
    "teaser": "../images/research/anydexgrasp.png"
  },
  "airexo2": {
    "name": "AirExo-2",
    "media": "media/airexo2.mp4"
  },
  "kdil": {
    "name": "Knowledge-Driven Imitation Learning",
    "shortName": "KDIL",
    "teaser": "../images/research/kdil.png"
  },
  "sime": {
    "name": "SIME",
    "teaser": "../images/research/sime.png"
  },
  "dense": {
    "name": "Dense Policy",
    "teaser": "../images/research/dsp.webp"
  },
  "foar": {
    "name": "FoAR",
    "media": "media/foar.mp4"
  },
  "mba": {
    "name": "Motion Before Action",
    "shortName": "MBA",
    "teaser": "media/mba-teaser.jpg",
    "teaserType": "photo"
  },
  "cage": {
    "name": "CAGE",
    "media": "media/cage.mp4"
  },
  "s2i": {
    "name": "S2I",
    "teaser": "../images/research/s2i.jpg"
  },
  "rise": {
    "name": "RISE",
    "media": "media/rise.mp4"
  },
  "oxe": {
    "name": "Open X-Embodiment",
    "media": "media/oxe.mp4"
  },
  "airexo": {
    "name": "AirExo",
    "media": "media/airexo.mp4"
  },
  "rh20t": {
    "name": "RH20T",
    "media": "media/rh20t.mp4"
  },
  "handover": {
    "name": "Dynamic Handover",
    "teaser": "../images/research/handover.webp",
    "teaserType": "photo"
  },
  "reactive": {
    "name": "Target-Referenced Reactive Grasping",
    "shortName": "Reactive Grasp",
    "teaser": "media/reactive-teaser.jpg",
    "teaserType": "photo"
  },
  "anygrasp": {
    "name": "AnyGrasp",
    "media": "media/anygrasp.mp4"
  },
  "transcg": {
    "name": "TransCG",
    "media": "media/transcg.mp4"
  },
  "graspness": {
    "name": "Graspness",
    "teaser": "../images/research/graspness.png"
  }
};

researchGallery.connections = [
  { paper: "anydexgrasp", related: "grasping" },
  { paper: "airexo2", related: "policy" },
  { paper: "mate", related: "policy" }
];

// The homepage publication rows own bibliographic information in both views.
researchGallery.readPublications = function(source) {
  const home = new URL('../', researchGallery.assetBase);
  function resolveLink(href) {
    const url = new URL(href, home);
    return home.protocol !== 'file:' && url.origin === 'https://tonyfang.net'
      ? new URL('.' + url.pathname + url.search + url.hash, home).href : url.href;
  }
  const papers = {};
  for (const row of source.querySelectorAll('tr[data-research-paper]')) {
    const id = row.dataset.researchPaper;
    const title = row.querySelector('papertitle a');
    const authors = row.querySelector('.paper-authors').cloneNode(true);
    for (const link of authors.querySelectorAll('a[href]')) link.href = resolveLink(link.getAttribute('href'));
    const venues = [...row.querySelectorAll('.paper-venue em')].map(el => el.textContent.trim());
    const resources = row.querySelector('.paper-links').cloneNode(true);
    resources.querySelectorAll('.github-stars').forEach(stars => stars.remove());
    papers[id] = {
      kind: researchGallery.themes.some(theme => theme.selected.includes(id)) ? 'selected' : 'other',
      ...researchGallery.previews[id], title: title.textContent.trim(), titleUrl: resolveLink(title.getAttribute('href')),
      authors, venue: venues[0], venues,
      honors: [...row.querySelectorAll('.paper-honor')],
      resources: [...resources.children].map(el => {
        const label = el.textContent.trim();
        return [label[0].toUpperCase() + label.slice(1), el.hasAttribute('href') ? resolveLink(el.getAttribute('href')) : null];
      })
    };
  }
  return papers;
};
