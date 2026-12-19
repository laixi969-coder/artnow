// Subject bounds from the original ArtNow photo studies let the offline client recompose without Vision.
export const examples = [
  {
    "id": "swim",
    "name": "游泳决赛",
    "photo": "swim",
    "style": "surreal",
    "draw": 10,
    "fields": {
      "title": "冲破水面",
      "zh": "ABOVE WATER",
      "note": "城市游泳公开赛    蝶泳决赛",
      "brand": "SWIM    /    LEAGUE",
      "date": "08.16"
    },
    "subject": {
      "ratio": 1.5,
      "box": [
        0.0,
        0.2176953,
        1.0,
        0.5333594
      ],
      "intent": {
        "kind": "velocity",
        "reason": "横向动作两侧伸展，斜切边缘避开动作区"
      }
    }
  },
  {
    "id": "film",
    "name": "水上放映",
    "photo": "swim",
    "style": "surreal",
    "draw": 6,
    "fields": {
      "title": "冲破水面",
      "zh": "ABOVE WATER",
      "note": "水上电影放映    海边夜场",
      "brand": "FILM    /    CLUB",
      "date": "08.16"
    },
    "subject": {
      "ratio": 1.5,
      "box": [
        0.0,
        0.2176953,
        1.0,
        0.5333594
      ],
      "intent": {
        "kind": "panorama",
        "reason": "横幅上方有留白，沿天际展开标题",
        "sky": "#032644"
      }
    }
  },
  {
    "id": "summer",
    "name": "露天放映",
    "photo": "summer",
    "style": "cinema",
    "draw": 10,
    "fields": {
      "title": "我们这一夏",
      "zh": "OUR SUMMER",
      "note": "海边放映会    黄昏场",
      "brand": "OPEN AIR    /    FILM",
      "date": "07.19"
    },
    "subject": {
      "ratio": 1.7777777777777777,
      "box": [
        0.0,
        0.2728711,
        1.0,
        0.7271289
      ],
      "intent": {
        "kind": "panorama",
        "reason": "横幅上方有留白，沿天际展开标题",
        "sky": "#d9c8b7"
      }
    }
  },
  {
    "id": "run",
    "name": "跑鞋上新",
    "photo": "run",
    "style": "brutal",
    "draw": 10,
    "fields": {
      "title": "疾速破界",
      "zh": "BREAK THE LIMIT",
      "note": "竞速跑鞋    轻量系列",
      "brand": "RUN    /    LAB",
      "date": "R — 03"
    },
    "subject": {
      "ratio": 1.5,
      "box": [
        0.1370166,
        0.0,
        0.7236475,
        0.9483203
      ],
      "intent": {
        "kind": "field",
        "reason": "主体四周色调连续，延展背景色突出轮廓",
        "sky": "#ce0a1f",
        "floor": "#ce0220"
      }
    }
  }
];
