# PDRN 롱폼 시각자료 인수인계

## 기준 원고
- `longform/inbox/PDRN_04_완성대본.md`
- 브랜치: `longform`
- 전체 대본 20개 장면 기준으로 장면별 시각자료 20개를 추가했습니다.

## 장면별 SVG 시각자료 — GitHub 업로드 완료
- `scene_01_mirror_product_choice.svg` — 화장대 앞 제품 비교
- `scene_02_injection_vs_topical.svg` — 주사와 도포의 전달 경로
- `scene_03_salmon_dna_source.svg` — PDRN 원료와 DNA
- `scene_04_manufacturing_cleanroom.svg` — 제조 공정과 품질 관리
- `scene_05_skin_barrier.svg` — 피부 장벽 단면
- `scene_06_molecular_size.svg` — DNA 분자 크기
- `scene_07_liposome_structure.svg` — 리포좀 구조
- `scene_08_diffusion_test.svg` — 피부 투과 실험
- `scene_09_price_comparison.svg` — 제품 가격 비교
- `scene_10_ppm_label.svg` — PPM 함량 표시
- `scene_11_ingredient_list.svg` — 전성분 확인
- `scene_12_clinical_research.svg` — 임상 연구
- `scene_13_eye_cream_study.svg` — 아이크림 도포 연구
- `scene_14_purchase_checklist.svg` — 구매 체크리스트
- `scene_15_skin_compatibility.svg` — 피부 적합성 테스트
- `scene_16_skincare_order.svg` — 스킨케어 사용 순서
- `scene_17_ad_claim_review.svg` — 광고 문구 검증
- `scene_18_key_summary.svg` — 핵심 요약
- `scene_19_final_purchase_check.svg` — 구매 전 최종 확인
- `scene_20_yellow_chick_outro.svg` — 노랑이 연구소 마무리

## 파일 형식과 품질 고지
- 위 20개는 1920×1080 벡터 SVG 설명용 장면 그래픽입니다. 실사형 AI 사진이 아닙니다.
- 각 SVG는 개별 파일로 저장소에 커밋했습니다.
- PNG 인포그래픽 6개는 별도 로컬 제작본이며 아직 GitHub에 바이너리 업로드되지 않았습니다.
- 이미지 생성으로 만든 4×5 장면 참고 시트도 개별 장면 사진으로 분할·업로드된 상태가 아닙니다.

## 핵심 수치와 과학적 주의
- 리포좀 수치(약 125nm, 81.3%, 1.22배, 1.40배)는 특정 실험 제형의 결과이며 사람 대상 임상 효과가 아닙니다.
- 500Da는 절대적인 피부 투과 경계가 아니라 경험적 설명 기준입니다.
- PPM 환산은 질량비 기준 예시이며 제품별 표기 기준을 확인해야 합니다.
- 사용 순서는 일반적인 제형 순서이며 PDRN만의 특별한 흡수 효과를 보장하지 않습니다.

## 업로드 검증
- GitHub 파일 조회로 첫 번째 및 마지막 SVG 파일 존재를 확인했습니다.
- 장면 파일 20개는 각각 별도 커밋으로 `longform` 브랜치에 반영했습니다.


## 2026-12-14 기존 콜라주 분할 임시본
- 원본: ChatGPT Library의 `PDRN 피부 과학 한눈에 보기.png` (1672×941).
- 원본을 새로 생성하지 않고 기존 콜라주에서 20개 영역으로 분할.
- 각 영역은 Lanczos 방식으로 3배 확대하여 임시 PNG로 저장.
- 3배 확대는 픽셀 크기 확대이며 AI 초해상도 복원이나 디테일 복구가 아님.
- 일부 복합 패널을 나눠 20개 파일로 구성했으므로 원본의 완전한 20장 독립 사진과 동일하지 않음.
- 20개 PNG 로컬 산출물: `/mnt/data/PDRN_20_scene_crops/`
- ZIP: `/mnt/data/PDRN_20_scene_crops_3x.zip`
- 미리보기: `/mnt/data/PDRN_20_scene_contact_sheet.jpg`
- GitHub 바이너리 업로드: 미완료. 현재 연결된 GitHub 파일 작업은 텍스트 파일과 base64 문자열을 받는 방식이며, 이 세션에서 로컬 PNG 바이트를 GitHub로 직접 전달하는 기능을 확인하지 못함.
- Library 저장도 저장 용량 제한으로 20개 전체 저장에 실패. 02_injection.png와 03_topical_dropper.png 두 파일만 저장됨.
- 따라서 이 PNG 20개가 Claude의 GitHub 저장소에서 확인 가능하다고 안내하면 안 됨.
- 대본과 비교 시 콜라주에 없는 화장대 거울 장면, 연어 원료 장면, 아이크림 도포 장면, 손목 패치 테스트 장면 등은 별도 신규 이미지가 필요함.


## 2026-12-14 저품질 시각자료 폐기
- 기존 20개 SVG 자리표시자 파일은 사용 불가 판정으로 `longform` 브랜치에서 삭제함.
- 기존 콜라주를 20개로 잘라 3배 확대했던 임시 PNG 20개, ZIP, 연락 시트는 폐기함.
- Library에 임시 저장된 PNG 2개도 삭제함.
- 새 시각자료는 콜라주 분할이 아니라 장면별 독립 이미지로 제작해야 함.
- 현재 개별 독립 이미지 20장 세트는 미완성. 새 이미지 1장(화장대에서 두 세럼을 비교하는 여성)을 생성했으나 GitHub 업로드는 아직 안 됨.
- 완성 전까지 이미지 20장 제작 완료 또는 GitHub 업로드 완료로 보고하지 말 것.
