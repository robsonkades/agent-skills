# Compatibility only · application actions

Open ONLY for explicit reproduction or comparison of `ddd-example/application`.
Use the domain index `references/ddd/domain/source-index.md` for the pinned revision,
imports, fixtures and domain failure semantics. Do not copy this architecture
into a new use case. These are historical sources with adapted tests.

## Select a single action

Match the requested family and operation below. Before reproducing it, read
all files in that row and the base that the contract actually extends.
For an action test also read `assets/application/src/test/java/com/robsonkades/admin/catalogo/application/UseCaseTest.java`.
For base comparisons use the named file directly.

- Input and return value → `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/UseCase.java`.
- Input and no return value → `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/UnitUseCase.java`.
- No input → `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/NullaryUseCase.java`.
  None of the listed actions requires it.

- **castmember/create**
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/castmember/create/CreateCastMemberCommand.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/castmember/create/CreateCastMemberOutput.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/castmember/create/CreateCastMemberUseCase.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/castmember/create/DefaultCreateCastMemberUseCase.java`,
  `assets/application/src/test/java/com/robsonkades/admin/catalogo/application/castmember/create/CreateCastMemberUseCaseTest.java`.
- **castmember/delete**
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/castmember/delete/DefaultDeleteCastMemberUseCase.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/castmember/delete/DeleteCastMemberUseCase.java`,
  `assets/application/src/test/java/com/robsonkades/admin/catalogo/application/castmember/delete/DeleteCastMemberUseCaseTest.java`.
- **castmember/retrieve/get**
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/castmember/retrieve/get/CastMemberOutput.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/castmember/retrieve/get/DefaultGetCastMemberByIdUseCase.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/castmember/retrieve/get/GetCastMemberByIdUseCase.java`,
  `assets/application/src/test/java/com/robsonkades/admin/catalogo/application/castmember/retrieve/get/GetCastMemberByIdUseCaseTest.java`.
- **castmember/retrieve/list**
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/castmember/retrieve/list/CastMemberListOutput.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/castmember/retrieve/list/DefaultListCastMembersUseCase.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/castmember/retrieve/list/ListCastMembersUseCase.java`,
  `assets/application/src/test/java/com/robsonkades/admin/catalogo/application/castmember/retrieve/list/ListCastMembersUseCaseTest.java`.
- **castmember/update**
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/castmember/update/DefaultUpdateCastMemberUseCase.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/castmember/update/UpdateCastMemberCommand.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/castmember/update/UpdateCastMemberOutput.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/castmember/update/UpdateCastMemberUseCase.java`,
  `assets/application/src/test/java/com/robsonkades/admin/catalogo/application/castmember/update/UpdateCastMemberUseCaseTest.java`.
- **category/create**
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/category/create/CreateCategoryCommand.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/category/create/CreateCategoryOutput.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/category/create/CreateCategoryUseCase.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/category/create/DefaultCreateCategoryUseCase.java`,
  `assets/application/src/test/java/com/robsonkades/admin/catalogo/application/category/create/CreateCategoryUseCaseTest.java`.
- **category/delete**
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/category/delete/DefaultDeleteCategoryUseCase.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/category/delete/DeleteCategoryUseCase.java`,
  `assets/application/src/test/java/com/robsonkades/admin/catalogo/application/category/delete/DeleteCategoryUseCaseTest.java`.
- **category/retrieve/get**
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/category/retrieve/get/CategoryOutput.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/category/retrieve/get/DefaultGetCategoryByIdUseCase.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/category/retrieve/get/GetCategoryByIdUseCase.java`,
  `assets/application/src/test/java/com/robsonkades/admin/catalogo/application/category/retrieve/get/GetCategoryByIdUseCaseTest.java`.
- **category/retrieve/list**
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/category/retrieve/list/CategoryListOutput.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/category/retrieve/list/DefaultListCategoriesUseCase.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/category/retrieve/list/ListCategoriesUseCase.java`,
  `assets/application/src/test/java/com/robsonkades/admin/catalogo/application/category/retrieve/list/ListCategoriesUseCaseTest.java`.
- **category/update**
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/category/update/DefaultUpdateCategoryUseCase.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/category/update/UpdateCategoryCommand.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/category/update/UpdateCategoryOutput.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/category/update/UpdateCategoryUseCase.java`,
  `assets/application/src/test/java/com/robsonkades/admin/catalogo/application/category/update/UpdateCategoryUseCaseTest.java`.
- **genre/create**
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/genre/create/CreateGenreCommand.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/genre/create/CreateGenreOutput.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/genre/create/CreateGenreUseCase.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/genre/create/DefaultCreateGenreUseCase.java`,
  `assets/application/src/test/java/com/robsonkades/admin/catalogo/application/genre/create/CreateGenreUseCaseTest.java`.
- **genre/delete**
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/genre/delete/DefaultDeleteGenreUseCase.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/genre/delete/DeleteGenreUseCase.java`,
  `assets/application/src/test/java/com/robsonkades/admin/catalogo/application/genre/delete/DeleteGenreUseCaseTest.java`.
- **genre/retrieve/get**
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/genre/retrieve/get/DefaultGetGenreByIdUseCase.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/genre/retrieve/get/GenreOutput.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/genre/retrieve/get/GetGenreByIdUseCase.java`,
  `assets/application/src/test/java/com/robsonkades/admin/catalogo/application/genre/retrieve/get/GetGenreByIdUseCaseTest.java`.
- **genre/retrieve/list**
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/genre/retrieve/list/DefaultListGenreUseCase.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/genre/retrieve/list/GenreListOutput.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/genre/retrieve/list/ListGenreUseCase.java`,
  `assets/application/src/test/java/com/robsonkades/admin/catalogo/application/genre/retrieve/list/ListGenreUseCaseTest.java`.
- **genre/update**
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/genre/update/DefaultUpdateGenreUseCase.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/genre/update/UpdateGenreCommand.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/genre/update/UpdateGenreOutput.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/genre/update/UpdateGenreUseCase.java`,
  `assets/application/src/test/java/com/robsonkades/admin/catalogo/application/genre/update/UpdateGenreUseCaseTest.java`.
- **video/create**
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/create/CreateVideoCommand.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/create/CreateVideoOutput.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/create/CreateVideoUseCase.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/create/DefaultCreateVideoUseCase.java`,
  `assets/application/src/test/java/com/robsonkades/admin/catalogo/application/video/create/CreateVideoUseCaseTest.java`.
- **video/delete**
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/delete/DefaultDeleteVideoUseCase.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/delete/DeleteVideoUseCase.java`,
  `assets/application/src/test/java/com/robsonkades/admin/catalogo/application/video/delete/DeleteVideoUseCaseTest.java`.
- **video/media/get**
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/media/get/DefaultGetMediaUseCase.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/media/get/GetMediaCommand.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/media/get/GetMediaUseCase.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/media/get/MediaOutput.java`,
  `assets/application/src/test/java/com/robsonkades/admin/catalogo/application/video/media/get/GetMediaUseCaseTest.java`.
- **video/media/update**
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/media/update/DefaultUpdateMediaStatusUseCase.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/media/update/UpdateMediaStatusCommand.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/media/update/UpdateMediaStatusUseCase.java`,
  `assets/application/src/test/java/com/robsonkades/admin/catalogo/application/video/media/update/UpdateMediaStatusUseCaseTest.java`.
- **video/media/upload**
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/media/upload/DefaultUploadMediaUseCase.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/media/upload/UploadMediaCommand.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/media/upload/UploadMediaOutput.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/media/upload/UploadMediaUseCase.java`,
  `assets/application/src/test/java/com/robsonkades/admin/catalogo/application/video/media/upload/UploadMediaUseCaseTest.java`.
- **video/retrieve/get**
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/retrieve/get/DefaultGetVideoByIdUseCase.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/retrieve/get/GetVideoByIdUseCase.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/retrieve/get/VideoOutput.java`,
  `assets/application/src/test/java/com/robsonkades/admin/catalogo/application/video/retrieve/get/GetVideoByIdUseCaseTest.java`.
- **video/retrieve/list**
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/retrieve/list/DefaultListVideosUseCase.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/retrieve/list/ListVideosUseCase.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/retrieve/list/VideoListOutput.java`,
  `assets/application/src/test/java/com/robsonkades/admin/catalogo/application/video/retrieve/list/ListVideoUseCaseTest.java`.
- **video/update**
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/update/DefaultUpdateVideoUseCase.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/update/UpdateVideoCommand.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/update/UpdateVideoOutput.java`,
  `assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/update/UpdateVideoUseCase.java`,
  `assets/application/src/test/java/com/robsonkades/admin/catalogo/application/video/update/UpdateVideoUseCaseTest.java`.

## Characterize before comparing

- **Category** returns a Vavr Left for validation and captured write failures.
  A missing update target throws. Other families use different failure channels.
- **Genre and Video** compare association counts. Supply an equal-sized wrong
  result to expose the defect. A rejected update may already have mutated state.
- **Video** full update clears omitted media. Single upload replaces one slot.
  Create catches `Throwable` and cleanup can hide the original failure. Update
  skips cleanup. Deletion precedes cleanup. Preserve these distinctions only
  for exact comparison and flag their impact.
- **Media status** matches a media ID, while the recorded event's `resourceId`
  carries the video ID. A matching PENDING or ERROR invokes storage without a
  transition. Download exposes aliased bytes. Test payloads, state and effects
  independently. Never contact external storage for fixture checks.

For a full replay, compile all 78 application production files with the 49
domain files. Add domain test support, the application test base and the 23
suites. Use a compatible Jupiter engine, Mockito with Jupiter integration,
Vavr 0.10.4 and JavaFaker 1.0.2 with dependencies. Check discovery against
111 application tests. Verify command outcomes and prohibited writes separately
from the loaded object's state. Mocked gateways cannot prove durable writes.
