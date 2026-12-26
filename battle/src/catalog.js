/* Extracted from original V2.6.2; no balancing changes. */
(function(root){const data={
  "source": "V2.6.2",
  "sourceSha256": "9aa443604473fdde4decbb4ffc9cab688657299090dab22a91731669ad2e39e1",
  "units": [
    {
      "id": "footman",
      "name": "1. 步卒",
      "atk": 22,
      "def": 32,
      "garrisonBonus": 30,
      "range": 1,
      "speed": 1,
      "aoe": 1,
      "food": 1.2,
      "manpower": 1,
      "req": {
        "cloth_armor": 1
      },
      "upgradeT2": {
        "req": {
          "leather_armor": 1
        },
        "refund": {
          "cloth_armor": 1
        }
      },
      "upgradeT3": {
        "req": {
          "iron_armor": 1
        },
        "refund": {
          "leather_armor": 1
        }
      },
      "counters": [
        "archer"
      ],
      "counteredBy": [
        "cavalry"
      ]
    },
    {
      "id": "shield_infantry",
      "name": "1. 刀盾兵營",
      "atk": 25,
      "def": 50,
      "range": 1,
      "speed": 1,
      "aoe": 1,
      "food": 1.4,
      "manpower": 1,
      "req": {
        "sword_t1": 1,
        "shield_t1": 1,
        "cloth_armor": 1
      },
      "upgradeT2": {
        "req": {
          "jian_t2": 1,
          "shield_t2": 1,
          "leather_armor": 1
        },
        "refund": {
          "sword_t1": 1,
          "shield_t1": 1,
          "cloth_armor": 1
        }
      },
      "upgradeT3": {
        "req": {
          "jian_t3": 1,
          "shield_t3": 1,
          "iron_armor": 1
        },
        "refund": {
          "jian_t2": 1,
          "shield_t2": 1,
          "leather_armor": 1
        }
      },
      "counters": [
        "archer",
        "gunner"
      ],
      "counteredBy": [
        "cavalry",
        "spearman"
      ]
    },
    {
      "id": "spearman",
      "name": "2. 長槍兵營",
      "atk": 30,
      "def": 35,
      "range": 2,
      "speed": 1,
      "aoe": 2,
      "food": 1.4,
      "manpower": 1,
      "req": {
        "spear_t1": 1,
        "cloth_armor": 1
      },
      "upgradeT2": {
        "req": {
          "spear_t2": 1,
          "leather_armor": 1
        },
        "refund": {
          "spear_t1": 1,
          "cloth_armor": 1
        }
      },
      "upgradeT3": {
        "req": {
          "spear_t3": 1,
          "iron_armor": 1
        },
        "refund": {
          "spear_t2": 1,
          "leather_armor": 1
        }
      },
      "counters": [
        "cavalry"
      ],
      "counteredBy": [
        "shield_infantry",
        "gunner"
      ]
    },
    {
      "id": "archer",
      "name": "3. 弓弩手營",
      "atk": 30,
      "def": 25,
      "range": 8,
      "speed": 1,
      "aoe": 1,
      "food": 1.4,
      "manpower": 1,
      "req": {
        "bow_t1": 1,
        "cloth_armor": 1
      },
      "upgradeT2": {
        "req": {
          "bow_t2": 1,
          "leather_armor": 1
        },
        "refund": {
          "bow_t1": 1,
          "cloth_armor": 1
        }
      },
      "upgradeT3": {
        "req": {
          "crossbow_t3": 1,
          "iron_armor": 1
        },
        "refund": {
          "bow_t2": 1,
          "leather_armor": 1
        }
      },
      "counters": [
        "spearman",
        "footman"
      ],
      "counteredBy": [
        "shield_infantry",
        "cavalry"
      ]
    },
    {
      "id": "cavalry",
      "name": "4. 精銳騎兵",
      "atk": 40,
      "def": 35,
      "range": 2,
      "speed": 1.2,
      "aoe": 2,
      "food": 2.2,
      "manpower": 1,
      "req": {
        "sword_t1": 1,
        "horse": 1,
        "leather_armor": 1
      },
      "upgradeT2": {
        "req": {
          "jian_t2": 1,
          "leather_armor": 1
        },
        "refund": {
          "sword_t1": 1,
          "leather_armor": 1
        }
      },
      "upgradeT3": {
        "req": {
          "jian_t3": 1,
          "iron_armor": 1
        },
        "refund": {
          "jian_t2": 1,
          "leather_armor": 1
        }
      },
      "counters": [
        "archer",
        "shield_infantry",
        "footman"
      ],
      "counteredBy": [
        "spearman"
      ]
    },
    {
      "id": "gunner",
      "name": "5. 神機火銃營",
      "atk": 50,
      "def": 25,
      "range": 6,
      "speed": 0.8,
      "aoe": 2,
      "food": 1.6,
      "manpower": 1,
      "usesGunpowder": true,
      "req": {
        "musket_t1": 1,
        "cloth_armor": 1
      },
      "upgradeT2": {
        "req": {
          "musket_t2": 1,
          "leather_armor": 1
        },
        "refund": {
          "musket_t1": 1,
          "cloth_armor": 1
        }
      },
      "upgradeT3": {
        "req": {
          "musket_t3": 1,
          "iron_armor": 1
        },
        "refund": {
          "musket_t2": 1,
          "leather_armor": 1
        }
      },
      "counters": [
        "spearman",
        "cavalry",
        "shield_infantry"
      ],
      "counteredBy": [
        "archer"
      ]
    },
    {
      "id": "artillery",
      "name": "6. 紅衣大砲營",
      "atk": 200,
      "def": 50,
      "range": 12,
      "speed": 0.5,
      "aoe": 4,
      "food": 8,
      "manpower": 5,
      "usesGunpowder": true,
      "fixedTier": 3,
      "req": {
        "cannon": 1,
        "iron_armor": 5
      },
      "counters": [
        "spearman",
        "cavalry",
        "shield_infantry",
        "archer"
      ],
      "counteredBy": []
    }
  ],
  "tierPower": {
    "1": 1,
    "2": 1.25,
    "3": 1.5
  },
  "siegeGear": {
    "ladder": [
      "攻城梯",
      8,
      0,
      2,
      8
    ],
    "ram": [
      "衝車",
      20,
      2,
      4,
      20
    ],
    "tower": [
      "攻城塔",
      40,
      4,
      8,
      24
    ],
    "catapult": [
      "投石車",
      30,
      4,
      5,
      25
    ],
    "ballista": [
      "床弩",
      20,
      5,
      4,
      15
    ],
    "trebuchet": [
      "重型投石機",
      60,
      8,
      10,
      45
    ],
    "engineer": [
      "工程器械",
      15,
      3,
      3,
      12
    ]
  },
  "specialtyTiers": [
    {
      "tier": "初窺",
      "bonus": 0.05
    },
    {
      "tier": "熟練",
      "bonus": 0.1
    },
    {
      "tier": "精通",
      "bonus": 0.15
    },
    {
      "tier": "宗師",
      "bonus": 0.2
    }
  ],
  "specialtyPool": {
    "martial": [
      {
        "name": "疾行",
        "effect": "部隊出征與凱旋行軍速度提升",
        "detail": "執掌軍政或統率出征／商隊時，部隊與行軍移動速度依等級額外提升 +5%～+20%。"
      },
      {
        "name": "佈陣",
        "effect": "守城與野戰防禦力／城防值提升",
        "detail": "執掌演武整軍令或督戰守城時，全軍基礎防禦力與城防係數額外提升 +5%～+20%。"
      },
      {
        "name": "槍將",
        "effect": "長槍兵系部隊攻擊傷害提升",
        "detail": "統率長槍兵營作戰或執掌軍令時，長槍兵營破陣攻擊力額外提升 +5%～+20%。"
      },
      {
        "name": "弓將",
        "effect": "弓弩手系部隊攻擊傷害提升",
        "detail": "統率弓弩手營作戰或執掌軍令時，遠程齊射攻擊力額外提升 +5%～+20%。"
      },
      {
        "name": "騎將",
        "effect": "騎兵系部隊攻擊傷害提升",
        "detail": "統率精銳騎兵衝鋒或執掌軍令時，騎兵突擊攻擊力額外提升 +5%～+20%。"
      },
      {
        "name": "威壓",
        "effect": "擔任商隊領隊或護衛主將降低遇襲率",
        "detail": "擔任遠行商隊領隊時，威懾沿途流寇使商隊遭遇劫殺機率降低 5%～20%。"
      },
      {
        "name": "陷陣",
        "effect": "主動出征（迎敵、剿匪、攻城）全軍攻擊提升",
        "detail": "率軍出城迎敵或遠征剿匪攻堅時，全軍總戰力額外乘算提升 +5%～+20%。"
      }
    ],
    "scholar": [
      {
        "name": "識人",
        "effect": "開棚招賢增加刷新人數與品級機會",
        "detail": "執掌招撫格物令開啟《開棚招賢》時，累積施政 8 日刷新流民與在野將領額外 +1～+4 人，且新刷將在野將領五維提升 +5～+20 點。"
      },
      {
        "name": "科研",
        "effect": "格物院典籍科技研析速度額外提升",
        "detail": "執掌招撫格物令時，格物院在崗格物士每日研析進度額外提升 +5%～+20%。"
      },
      {
        "name": "醫術",
        "effect": "降低重傷惡化率",
        "detail": "執掌招撫格物令時，傷員每日自然康復速度提升、重傷惡化率顯著降低（最低 0%）。"
      },
      {
        "name": "藥理",
        "effect": "醫館藥坊製造醫藥品效率提升",
        "detail": "督導醫館藥坊煉製止血散、金創藥與九轉還魂丹時，產速額外提升 +5%～+20%。"
      }
    ],
    "agri": [
      {
        "name": "開荒",
        "effect": "村莊建設「開墾農地」施工速度提升",
        "detail": "執掌勸課農麻令時，開墾新農地施工進度額外提升 +5%～+20%。"
      },
      {
        "name": "精耕",
        "effect": "稻田、麻田、藥田收成產量額外提升",
        "detail": "執掌勸課農麻令時，稻田、麻田、藥田期滿收成產量額外加成 +5%～+20%。"
      },
      {
        "name": "馴獸",
        "effect": "農場家畜育種效率提升",
        "detail": "執掌勸課農麻令時，農場家畜育種與山林狩獵效率額外提升 +5%～+20%。"
      },
      {
        "name": "儲糧",
        "effect": "爆倉超限時降低受潮損耗機率",
        "detail": "執掌勸課農麻令時，倉庫超限受潮損耗機率大幅降低 5%～20%。"
      }
    ],
    "craft": [
      {
        "name": "巧匠",
        "effect": "兵械軍工坊製造武器甲冑火器速度提升",
        "detail": "執掌考工營造令時，兵械軍工坊鍛造冷兵器與火器速度額外提升 +5%～+20%。"
      },
      {
        "name": "築城",
        "effect": "村莊建設所有建築與城防建造速度提升",
        "detail": "執掌考工營造令時，村莊建設 5 格施工隊列建造速度額外提升 +5%～+20%。"
      },
      {
        "name": "冶煉",
        "effect": "冶煉鑄造坊提煉金屬鑄錠速度提升",
        "detail": "執掌考工營造令時，冶煉鑄造坊煉鐵、煉鋼與青銅黃銅產速額外提升 +5%～+20%。"
      },
      {
        "name": "天衣",
        "effect": "紡織染坊製造布衣絲綢服飾速度提升",
        "detail": "執掌考工營造令時，紡織染坊織造禦寒衣物與絲綢錦緞速度額外提升 +5%～+20%。"
      },
      {
        "name": "百鍊",
        "effect": "所有 7 大工坊完工機率額外產出 +1 單位",
        "detail": "執掌考工營造令時，7 大工坊每次完工額外獲得 +1 單位成品的機率再提升 +5%～+20%。"
      }
    ],
    "trade": [
      {
        "name": "議價",
        "effect": "提升買入折扣與賣出溢價優勢",
        "detail": "執掌通商惠工令或領隊互市時，提高觸發議價機率並使買入更低、賣出更高（+5%～+20%）。"
      },
      {
        "name": "商路",
        "effect": "遠行商隊往返城鎮移動速度提升",
        "detail": "擔任遠行商隊領隊時，熟悉官道商路使往返行進速度額外提升 +5%～+20%。"
      },
      {
        "name": "通商",
        "effect": "定期商約轉運費與貿易稅率降低",
        "detail": "執掌通商惠工令時，大幅減免定期商約距離轉運費並加速城鎮佔有度累積。"
      }
    ]
  },
  "extraSpecialtyNames": {
    "martial": [
      "盾將",
      "火器",
      "軍需",
      "鼓舞",
      "固守"
    ],
    "scholar": [
      "授業",
      "仁心"
    ],
    "agri": [
      "圍獵",
      "林務"
    ],
    "craft": [
      "精製"
    ],
    "trade": [
      "馱運",
      "營商"
    ]
  }
}; root.BATData=data; if(typeof module!=="undefined")module.exports=data;})(globalThis);
