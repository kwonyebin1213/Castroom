# Castroom

비공개 테스트용 착용컷 생성 스튜디오입니다. 모델 기본값은 gpt-image-2.5-flare입니다.

`bash scripts/build.sh`로 배포 번들을 생성하고 `node scripts/validate-artifact.mjs`로 확인합니다.

실제 생성은 배포 환경의 서버 전용 `OPENAI_API_KEY`가 필요합니다. 키가 없으면 UI에서 모델별 샘플 결과를 제공하며 생성 API는 503을 반환합니다. 테스트 버전은 사이트의 비공개 접근 제어를 사용합니다.
