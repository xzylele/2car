// Downloads real CC-licensed car photographs from Wikimedia Commons into public/mock/cars/*.jpg
// Usage: node scripts/download-mock-car-photos.mjs
import { existsSync, mkdirSync, statSync, writeFileSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const outDir = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "mock", "cars");
mkdirSync(outDir, { recursive: true });

const USER_AGENT = "2carMockSeeder/1.0 (https://localhost:3000; local-dev-seed)";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Commons path helper -> standard 960px & 1280px pre-cached Wikimedia thumbnail URLs
function thumbUrls(commonsPath) {
  const fileName = commonsPath.split("/").at(-1);
  return [
    `https://upload.wikimedia.org/wikipedia/commons/thumb/${commonsPath}/960px-${fileName}`,
    `https://upload.wikimedia.org/wikipedia/commons/thumb/${commonsPath}/1280px-${fileName}`,
    `https://upload.wikimedia.org/wikipedia/commons/${commonsPath}`,
  ];
}

const CAR_PHOTOS = {
  "honda-civic": [
    "8/83/HONDA_CIVIC_SEDAN_%28FE%2CFL%29_China.jpg",
    "9/90/HONDA_CIVIC_SEDAN_%28FE%2CFL%29_China_%283%29.jpg",
    "8/88/HONDA_CIVIC_SEDAN_%28FE%2CFL%29_China_%288%29.jpg",
  ],
  "honda-city-hb": [
    "c/cc/2021_Honda_City_Hatchback_e-HEV_RS.jpg",
    "6/62/2021_Honda_City_Hatchback_e-HEV_RS_%28Rear%29.jpg",
    "b/ba/2022_Honda_City_Hatchback_RS%2C_IIMS_Hybrid%2C_Grand_City%2C_Central_Surabaya.jpg",
  ],
  "honda-hrv": [
    "4/4a/Honda_HR-V_Hybrid_1X7A0427.jpg",
    "6/60/Honda_HR-V_Hybrid_1X7A0388.jpg",
    "6/64/Honda_HR-V_eHEV_Advance_%28III%29_%E2%80%93_f_31122023.jpg",
  ],
  "honda-crv": [
    "4/4d/Honda_CR-V_%286th_generation%29_hybrid_1X7A0866.jpg",
    "a/a8/HONDA_CR-V_SIXTH_GENERATION_China_%2826%29.jpg",
    "3/30/2023_Honda_CR-V_EX-L_4WD_in_Radiant_Red_Metallic%2C_rear_right.jpg",
  ],
  "toyota-yaris-ativ": [
    "d/d6/2022_Toyota_Yaris_ATIV_1.2_Premium_Luxury.jpg",
    "f/fe/2022_Toyota_Yaris_ATIV_1.2_Premium_Luxury_%282%29.jpg",
  ],
  "toyota-yaris-cross": [
    "7/73/2023_Toyota_Yaris_Cross_1.5_HEV_S_GR_Parts_%28AC200%29_%28Front%29.jpg",
    "7/7f/Toyota_Yaris_Cross_%28AC200%29_1.5_G_2023_%281%29.jpg",
    "e/e6/Toyota_Yaris_Cross_%28AC200%29_1.5_G_2023_%28interior%29.jpg",
  ],
  "toyota-camry": [
    "e/e1/TOYOTA_CAMRY_%28XV70%29_China.jpg",
    "8/89/TOYOTA_CAMRY_%28XV70%29_China_%283%29.jpg",
    "3/3a/TOYOTA_CAMRY_%28XV70%29_China_%285%29.jpg",
  ],
  "toyota-fortuner": [
    "4/46/Toyota_Fortuner_4x4_Legender_%28LTD%29_2-Tone_White_Pearl-Black.jpg",
    "0/0e/Toyota_Fortuner_4x4_Legender_%28LTD%29_2022.jpg",
    "f/f1/Toyota_Fortuner_GUN166_Legender_2.8_Q_4x2_Gray_Metallic_02.jpg",
  ],
  "toyota-hilux-revo": [
    "f/fd/2020_Toyota_Hilux_Revo_4x4_Double-Cab_2.8_Rocco.jpg",
    "1/1d/2020_Toyota_Hilux_Revo_4x4_Double-Cab_2.8_Rocco_%28Rear%29.jpg",
  ],
  "toyota-commuter": [
    "8/89/2019_Toyota_HiAce_Commuter.jpg",
    "9/97/2019_Toyota_HiAce_Commuter_Deluxe.jpg",
  ],
  "isuzu-dmax": [
    "c/cd/2020_Isuzu_D-Max_X-Series_Hi-Lander_4-Door_1.9_Ddi.jpg",
    "e/e7/2020_Isuzu_D-Max_X-Series_Hi-Lander_4-Door_1.9_Ddi_%28Rear%29.jpg",
  ],
  "isuzu-mux": [
    "3/3c/Isuzu_MU-X_RJ_3.0_LS-E_4x2_Onyx_Black_-_front.jpg",
    "1/11/Isuzu_MU-X_RJ_3.0_LS-E_4x2_Onyx_Black_-_rear.jpg",
  ],
  "byd-atto3": [
    "3/3e/BYD_Atto_3_1X7A6491.jpg",
    "1/10/BYD_Atto_3_1X7A6494.jpg",
    "7/78/BYD_Atto_3_1X7A6495.jpg",
  ],
  "byd-dolphin": [
    "4/44/BYD_Dolphin_IAA_2023_1X7A0634.jpg",
    "0/06/BYD_Dolphin_IAA_2023_1X7A0365.jpg",
  ],
  "byd-seal": [
    "f/ff/BYD_Seal_IAA_2023_1X7A0371.jpg",
    "4/4d/BYD_Seal%2C_IAA_Open_Space_2023%2C_Munich_%28P1120204%29.jpg",
    "f/f6/BYD_Seal_IAA_2023_1X7A0502.jpg",
  ],
  "ford-ranger": [
    "e/ee/Ford_Ranger_4x4_Wildtrak_2022.jpg",
    "5/58/Ford_Ranger_Wildtrak_%28T6%2C_P375%29_1X7A6170.jpg",
    "f/f3/Ford_Ranger_4x4_Wildtrak_2022_%281%29%CC%A0.jpg",
  ],
  "ford-everest": [
    "c/c6/Ford_Everest_III_01_--_Bangkok_Motor_Show_--_2022-03-23.jpg",
    "0/00/Ford_Everest_III_02_--_Bangkok_Motor_Show_--_2022-03-23.jpg",
    "b/b1/Ford_Everest_Titanium_29082022.jpg",
  ],
  "mazda-cx30": [
    "9/9a/MAZDA_CX-30_China.jpg",
    "7/7a/MAZDA_CX-30_China_%283%29.jpg",
    "1/10/MAZDA_CX-30_CHINA_VERSION_INTERIOR.jpg",
  ],
  "mitsubishi-xpander": [
    "4/49/Mitsubishi_Xpander_Cross_2022_%281%29.jpg",
    "d/da/Mitsubishi_Xpander_Cross_2023.jpg",
    "8/83/Mitsubishi_Xpander_Cross_2022_interior.jpg",
  ],
  "mitsubishi-pajero-sport": [
    "0/04/2020_Mitsubishi_Pajero_Sport_Dakar_4x2_2.4_KR1W_%2820211007%29_01.jpg",
    "1/18/2020_Mitsubishi_Pajero_Sport_Dakar_4x2_2.4_KR1W_%2820211007%29_02.jpg",
  ],
  "mg-mg4": [
    "4/4f/MG4_EV_Automesse_Ludwigsburg_2022_1X7A5920.jpg",
    "0/06/MG4_EV_Automesse_Ludwigsburg_2022_1X7A5873.jpg",
    "2/2c/MG4_EV%2C_Worms_%28P1180575%29.jpg",
  ],
  "gwm-haval-h6": [
    "2/2f/2021_Haval_H6_HEV_Ultra.jpg",
    "9/97/2021_Haval_H6_HEV_Pro.jpg",
    "b/be/2021_Haval_H6_HEV_Pro_%28Rear%29.jpg",
  ],
  "bmw-330e": [
    "b/b1/BMW_G20_330e_M_Sport_Black_Sapphire_Metallic_%281%29.jpg",
    "a/a4/BMW_G20_330e_M_Sport_Black_Sapphire_Metallic_%282%29.jpg",
    "b/b7/BMW_G20_330e_M_Sport_Black_Sapphire_Metallic_%289%29.jpg",
  ],
  "mercedes-c43": [
    "c/c0/Mercedes-AMG_C_43_%28W206%29_IMG_0249.jpg",
    "e/ea/Mercedes-AMG_C_43_%28W206%29_IMG_0256.jpg",
    "5/50/Mercedes-AMG_C_43_%28W206%29_IMG_7393.jpg",
  ],
  // --- Batch 2: 30 additional cars balanced across all 15 brands ---
  "nissan-almera": [
    "c/cc/Nissan_Almera_N18_1.0_VL_Turbo_Gun_Metallic.jpg",
    "7/75/Nissan_Almera_%28N18%29_1.0_Turbo_VLT_%28With_Tomei_Bodykit_Option%29.jpg",
    "1/1c/Nissan_Almera_%28N18%29_1.0_Turbo_VLT_%28With_Tomei_Bodykit_Option%29_%28Rear%29.jpg",
  ],
  "nissan-kicks": [
    "c/c5/2026_Nissan_Kicks_e-Power_SV_%28Thailand%29_front_view.jpg",
    "b/bb/0_Nissan_Kicks_%28P15%29_1.jpg",
    "b/b2/0_Nissan_Kicks_%28P15%29_2.jpg",
  ],
  "nissan-terra": [
    "e/e3/2019_Nissan_Terra_2.5_VL_4x2_WD23_%2820190722%29.jpg",
    "5/52/2019_Nissan_Terra_2.5_VL_4x2_WD23_%2820200222%29.jpg",
    "5/54/2018_Nissan_Terra_2.5_VL_4x2_WD23_%2820200225%29.jpg",
  ],
  "nissan-navara": [
    "9/93/Nissan_Navara_Pro-4X_2022_%281%29.jpg",
    "0/0e/Nissan_Navara_Pro-4X_2022_%282%29.jpg",
    "8/81/2020_Nissan_Navara_Double-Cab_4WD_PRO-4X_%28Rear%29.jpg",
  ],
  "suzuki-swift": [
    "3/3d/Suzuki_Swift_1.2_GLX_2018_%2839796731854%29.jpg",
    "a/a2/2021_Suzuki_Swift_GLX_%28Rear%29.jpg",
    "f/f6/Suzuki_Swift_1.2_GLX_2019_%282%29.jpg",
  ],
  "suzuki-xl7": [
    "6/68/2020_Suzuki_XL7_GLX.jpg",
    "0/03/2020_Suzuki_XL7_GLX_%28Rear%29.jpg",
    "3/39/2020_Suzuki_XL7_Zeta_1.5_NC22S_%2820210307%29_01.jpg",
  ],
  "suzuki-ciaz": [
    "9/92/2016-2017_Suzuki_Ciaz_GLX_1.4_VC41S_%2820210922%29.jpg",
    "e/e7/Suzuki_Ciaz_%2853580686114%29.jpg",
    "1/1d/Suzuki_Ciaz_interior.jpg",
  ],
  "subaru-xv": [
    "b/b0/2019_Subaru_XV_2.0i-P_GT_Edition_%281%29.jpg",
    "7/71/2019_Subaru_XV_2.0i-P_GT_Edition_%287%29.jpg",
    "6/69/2019_Subaru_XV_2.0i-P_GT_Edition_%289%29.jpg",
  ],
  "subaru-forester": [
    "3/38/SUBARU_FORESTER_%28SK%29_China_%288%29.jpg",
    "1/17/SUBARU_FORESTER_%28SK%29_China_%289%29.jpg",
    "1/1e/SUBARU_FORESTER_%28SK%29_China_%2810%29.jpg",
  ],
  "subaru-wrx": [
    "1/1e/Subaru_WRX_%28VB%29_Washington_DC_Metro_Area%2C_USA.jpg",
    "6/63/Subaru_WRX_%28VB%29_Washington_DC_Metro_Area%2C_USA_%281%29.jpg",
    "2/28/Subaru_WRX_%28VB%29_Washington_DC_Metro_Area%2C_USA_%282%29.jpg",
  ],
  "chevrolet-captiva": [
    "1/15/Chevrolet_Captiva_CN202S_FL2_1.5T_Premier_Tungsten_Grey_Metallic.jpg",
    "5/55/2020_Chevrolet_Captiva_1.5T_LT.jpg",
    "3/3a/Chevrolet_Captiva_1.5T_LT_2020.jpg",
  ],
  "chevrolet-colorado": [
    "9/95/Chevrolet_Colorado_High_Country_2018_%2846414614972%29.jpg",
    "5/55/2018_Chevrolet_Colorado_High_Country.jpg",
    "9/94/2018_Chevrolet_Colorado_High_Country_%282%29.jpg",
  ],
  "chevrolet-trailblazer": [
    "e/e1/Chevrolet_Trailblazer_facelift_01_Thailand_2022-03-09.jpg",
    "c/c5/Chevrolet_Trailblazer_facelift_02_Thailand_2022-03-09.jpg",
  ],
  "bmw-x1": [
    "f/fb/BMW_U11_X1_M35i_IMG_0023.jpg",
    "1/11/BMW_U11_X1_M35i_IMG_9710.jpg",
    "1/1b/BMW_U11_X1_M35i_IMG_9512.jpg",
  ],
  "bmw-530e": [
    "1/15/BMW_G30_530e_IMG_3861.jpg",
    "d/db/BMW_G30_530e_IMG_3862.jpg",
    "5/57/BMW_G30_530e_IMG_4327.jpg",
  ],
  "bmw-x3": [
    "d/d2/BMW_X3_xDrive20d_M_Sport_%28G01%29_front.jpg",
    "5/58/BMW_X3_xDrive20d_M_Sport_%28G01%29_rear.jpg",
    "c/c2/2018_BMW_X3_xDrive30d_M_Sport_Automatic_3.0_Front.jpg",
  ],
  "mercedes-glc": [
    "6/6c/Mercedes-AMG_X254_43_IMG_9837.jpg",
    "c/c8/Mercedes-AMG_X254_43_IMG_9851.jpg",
  ],
  "mercedes-e300e": [
    "c/cd/Mercedes-Benz_W213_Facelift_IMG_3410.jpg",
    "4/48/Mercedes-Benz_W213_Facelift_IMG_3411.jpg",
    "4/4c/Mercedes-Benz_W213_Facelift_IMG_3726.jpg",
  ],
  "mercedes-gla": [
    "b/bd/Mercedes-Benz_H247_IMG_3406.jpg",
    "6/6c/Mercedes-Benz_H247_IMG_3407.jpg",
    "b/bb/Mercedes-Benz_H247_IMG_2599.jpg",
  ],
  "mazda-2": [
    "6/64/Mazda2_%28DL%29_Sedan_in_Bangkok_Thailand_01.jpg",
    "a/a1/Mazda2_%28DL%29_Sedan_in_Bangkok_Thailand_02.jpg",
    "5/5f/Mazda2_%28DL%29_Sedan_in_Bangkok_Thailand_05.jpg",
  ],
  "mazda-3": [
    "4/40/Mazda3_%28BP%29_1X7A7264.jpg",
    "b/b9/Mazda3_%28BP%29_X_e-Skyactiv-X_IMG_9015.jpg",
    "2/29/Mazda3_%28BP%29_X_e-Skyactiv-X_IMG_9020.jpg",
  ],
  "mazda-cx5": [
    "f/f8/Mazda_CX-5_%28KF%29_Facelift_1X7A0331_%282%29.jpg",
    "6/6b/2017_Mazda_CX-5_%28KF%29_Maxx_2WD_wagon_%282018-11-02%29_02.jpg",
    "8/85/2017_Mazda_CX-5_%28KF%29_Maxx_2WD_wagon_%282018-11-02%29_01.jpg",
  ],
  "mg-zsev": [
    "3/32/MG_ZS_EV_Facelift_IMG_5513.jpg",
    "8/84/MG_ZS_EV_Facelift_IMG_5514.jpg",
    "7/7a/MG_ZS_EV_facelift_01_France_2021-11-06.jpg",
  ],
  "mg-hsphev": [
    "f/f0/MG_HS_PHEV_IMG_5522.jpg",
    "e/ef/MG_HS_PHEV_IMG_5526.jpg",
  ],
  "gwm-oragoodcat": [
    "b/bf/ORA_Funky_Cat_1X7A7359.jpg",
    "a/a5/ORA_Funky_Cat_1X7A7360.jpg",
    "e/e7/ORA_Funky_Cat_1X7A7361.jpg",
  ],
  "gwm-tank300": [
    "2/24/WEY_Tank_300_002.jpg",
    "3/3f/WEY_Tank_300_006.jpg",
    "d/d7/WEY_Tank_300_007.jpg",
  ],
  "ford-raptor": [
    "3/3f/Ford_Ranger_Raptor_%28P703%29_1X7A6774.jpg",
    "2/27/Ford_Ranger_Raptor_%28P703%29_1X7A6776.jpg",
    "b/b2/Ford_Ranger_Raptor_%28P703%29_1X7A6978.jpg",
  ],
  "isuzu-vcross": [
    "f/f6/Isuzu_D-Max_III_IMG001.jpg",
    "6/61/Isuzu_D-Max_III_IMG001_%282%29.jpg",
    "c/c4/Isuzu_D-Max_III_001.jpg",
  ],
  "mitsubishi-triton": [
    "e/e6/PIMS_2024_-_Mitsubishi_Triton_Athlete_4WD_%28front%29.jpg",
    "7/7a/PIMS_2024_-_Mitsubishi_Triton_Athlete_4WD_%28rear%29.jpg",
    "1/12/PIMS_2024_-_Mitsubishi_Triton_Athlete_4WD_%28dashboard%29.jpg",
  ],
  "byd-m6": [
    "1/1d/2024_BYD_M6_Extended.jpg",
    "b/b9/%28SGP-Singapore%29_Showcar_BYD_M6_No-plate_2024-10-24_-_2.jpg",
    "2/25/2024_BYD_M6_Superior_%28Indonesia%29_interior.jpg",
  ],
  // --- Batch 3: 30 Thai-market EVs (BYD, Deepal, Zeekr, XPeng, AION, Chery, JAECOO) ---
  "ev-byd-sealion7": [
    "0/08/BYD_Sealion_07_EV_DSC_8264.jpg",
    "3/35/BYD_Sealion_07_EV_DSC_8263.jpg",
    "d/d4/BYD_Sealion_07_EV_DSC_8259.jpg",
  ],
  "ev-byd-sealion7-rwd": [
    "b/be/BYD_Sealion_7_Classic-Gala_2025_DSC_0775.jpg",
    "f/f0/BYD_Sealion_7%2C_Frankfurt_%2820251115-P1074666%29.jpg",
  ],
  "ev-byd-sealion6": [
    "8/84/BYD_Song_Plus_DM-i_001.jpg",
    "4/46/BYD_Song_Plus_DM-i_002.jpg",
    "3/3c/BYD_Song_Plus_DM-i_IMG003.jpg",
  ],
  "ev-byd-denzad9": [
    "0/07/Denza_D9_DM-i_IAA_2025_DSC_2040.jpg",
    "a/ab/Denza_D9_DM-i_IAA_2025_DSC_2042.jpg",
    "3/38/Denza_D9_IAA_2023_1X7A0031.jpg",
  ],
  "ev-byd-atto3-b": [
    "e/e3/BYD_Yuan_Plus_II_007.jpg",
    "1/16/BYD_Yuan_Plus_II_009.jpg",
    "a/a6/BYD_Yuan_Plus_II_010.jpg",
  ],
  "ev-deepal-s07": [
    "9/9f/Shenlan_S7_005.jpg",
    "f/f5/Shenlan_S7_007.jpg",
    "2/24/Shenlan_S7_008.jpg",
  ],
  "ev-deepal-l07": [
    "a/a3/Deepal_L07_001.jpg",
    "b/b2/Deepal_L07_002.jpg",
    "6/68/Deepal_L07_003.jpg",
  ],
  "ev-deepal-e07": [
    "e/e7/Changan_Nevo_E07_front_view.jpg",
    "4/4d/Changan_Nevo_E07_side_view.jpg",
    "8/8e/Changan_Nevo_E07_rear_view.jpg",
  ],
  "ev-deepal-s05": [
    "c/ca/Deepal_S05_001.jpg",
    "d/d0/Deepal_S05_002.jpg",
    "0/0a/Changan_Deepal_S05%2C_Munich_%2820250909-P1050605%29.jpg",
  ],
  "ev-zeekr-x": [
    "1/1c/Zeekr_X_001.jpg",
    "f/f3/Zeekr_X_002.jpg",
    "e/e8/Zeekr_X_006.jpg",
  ],
  "ev-zeekr-009": [
    "e/e4/Zeekr_009_006.jpg",
    "0/07/Zeekr_009_008.jpg",
    "1/10/Zeekr_009_009.jpg",
  ],
  "ev-zeekr-7x": [
    "4/47/Zeekr_7X_001.jpg",
    "b/bd/Zeekr_7X_002.jpg",
    "a/a5/Zeekr_7X_003.jpg",
  ],
  "ev-zeekr-001": [
    "c/c5/Zeekr_001_facelift_001.jpg",
    "e/e3/Zeekr_001_facelift_004.jpg",
    "1/1c/Zeekr_001_by_the_curb.jpg",
  ],
  "ev-zeekr-007": [
    "7/77/Zeekr_007_electric_sedan_01.jpg",
    "a/a3/Zeekr_007_electric_sedan_02.jpg",
    "2/20/Zeekr_007_electric_sedan_03.jpg",
  ],
  "ev-xpeng-g6": [
    "c/cd/XPeng_G6_%282025%29_IAA_2025_DSC_1799.jpg",
    "8/85/XPeng_G6_%282025%29_IAA_2025_DSC_1802.jpg",
    "4/49/XPeng_G6_%282025%29_IAA_2025_DSC_2057.jpg",
  ],
  "ev-xpeng-x9": [
    "3/3a/XPeng_X9_IAA_2025_DSC_2063.jpg",
    "1/16/XPeng_X9_IAA_2025_DSC_2065.jpg",
    "2/27/XPeng_X9_001.jpg",
  ],
  "ev-xpeng-p7": [
    "8/8d/XPeng_P7%2B_IAA_2025_DSC_2059.jpg",
    "1/1b/XPeng_P7%2B_IAA_2025_DSC_2061.jpg",
    "6/6f/XPeng_P7%2B_002.jpg",
  ],
  "ev-xpeng-g9": [
    "4/42/XPeng_G9_IAA_2023_1X7A0192.jpg",
    "c/cb/XPeng_G9_IAA_2023_1X7A0606.jpg",
    "b/b9/XPeng_G9_%282025%29_IAA_2025_DSC_2054.jpg",
  ],
  "ev-aion-yplus": [
    "a/a9/Aion_Y_Plus_IMG001.jpg",
    "2/28/Aion_Y_Plus_003.jpg",
    "8/87/Aion_Y_Plus_004.jpg",
  ],
  "ev-aion-es": [
    "7/79/GAC_Aion_ES_Suave_Silver.jpg",
    "3/32/GAC_Aion_ES_Suave_Silver_01.jpg",
    "8/84/GAC_Aion_ES_Suave_Silver_02.jpg",
  ],
  "ev-aion-v": [
    "7/71/GAC_Aion_V_%28second_generation%29_IAA_2025_DSC_1406.jpg",
    "2/2e/GAC_Aion_V_%28second_generation%29_IAA_2025_DSC_1407.jpg",
    "b/b2/Aion_V_II_003.jpg",
  ],
  "ev-aion-hyptec-ht": [
    "b/b7/Aion_Hyper_HT_001.jpg",
    "2/23/Aion_Hyper_HT_002.jpg",
    "5/5a/Aion_Hyper_HT_003.jpg",
  ],
  "ev-aion-hyptec-gt": [
    "0/0b/2023_GAC_Aion_Hyper_GT.jpg",
    "4/42/Aion_Hyper_GT_002.jpg",
    "6/66/Aion_Hyper_GT_004.jpg",
  ],
  "ev-chery-omoda-c5": [
    "f/f4/Omoda_E5_IAA_2025_DSC_2133.jpg",
    "8/83/Omoda_E5_IAA_2025_DSC_2239.jpg",
    "4/44/Omoda_E5_IAA_2025_DSC_2243.jpg",
  ],
  "ev-chery-eq7": [
    "d/d4/Chery_eQ7_001.jpg",
    "b/bd/Chery_eQ7_002.jpg",
    "8/8e/Chery_eQ7_003.jpg",
  ],
  "ev-chery-v23": [
    "6/63/ICAR_V23_001.jpg",
    "f/f0/ICAR_V23_002.jpg",
    "5/51/ICAR_V23_003.jpg",
  ],
  "ev-chery-tiggo8": [
    "4/41/Chery_Tiggo_8_Pro_PHEV_001.jpg",
    "1/14/Chery_Tiggo_8_Pro_PHEV_002.jpg",
    "d/de/2023_Chery_Tiggo_8_Pro_PHEV.jpg",
  ],
  "ev-jaecoo-6-blk": [
    "f/fb/Chery_J6_Phantom_Edition_%28Front%29.jpg",
    "f/f6/Jaecoo_6_black_rear.jpg",
  ],
  "ev-jaecoo-6-grn": [
    "8/89/2024_iCar_03%2C_front_right.jpg",
    "b/b1/ICAR_03_001.jpg",
    "0/09/ICar_03_002.jpg",
  ],
  "ev-jaecoo-7": [
    "d/d2/2024_Jaecoo_J7.jpg",
    "7/7c/2024_Jaecoo_J7_2.jpg",
    "3/30/2024_Jaecoo_J7_3.jpg",
  ],
};

function isValidJpeg(filePath) {
  if (!existsSync(filePath)) return false;
  const st = statSync(filePath);
  if (st.size < 15_000) return false;
  const head = readFileSync(filePath).subarray(0, 3).toString("hex");
  return head === "ffd8ff";
}

async function fetchJpeg(commonsPath) {
  const candidates = thumbUrls(commonsPath);
  for (const url of candidates) {
    for (let attempt = 1; attempt <= 3; attempt++) {
      const res = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
      if (res.status === 200) {
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length >= 15_000 && buf.subarray(0, 3).toString("hex") === "ffd8ff") {
          return buf;
        }
      }
      if (res.status === 429) {
        await sleep(2500 * attempt);
        continue;
      }
      break;
    }
  }
  throw new Error(`Failed to fetch valid JPEG for ${commonsPath}`);
}

let downloaded = 0;
let skipped = 0;
const failures = [];

for (const [slug, paths] of Object.entries(CAR_PHOTOS)) {
  for (let i = 0; i < paths.length; i++) {
    const target = join(outDir, `${slug}-${i + 1}.jpg`);
    if (isValidJpeg(target)) {
      skipped++;
      continue;
    }
    try {
      await sleep(450);
      const buf = await fetchJpeg(paths[i]);
      writeFileSync(target, buf);
      downloaded++;
      console.log(`✓ ${slug}-${i + 1}.jpg (${Math.round(buf.length / 1024)} KB)`);
    } catch (err) {
      failures.push({ file: `${slug}-${i + 1}.jpg`, error: err.message });
      console.error(`✗ ${slug}-${i + 1}.jpg:`, err.message);
    }
  }
}

console.log(`\nDone: downloaded=${downloaded}, skipped=${skipped}, failures=${failures.length}`);
if (failures.length > 0) process.exit(1);
