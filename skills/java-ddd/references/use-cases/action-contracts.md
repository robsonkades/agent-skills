# Compatibility only · application actions

Open ONLY for explicit reproduction or comparison of `ddd-example/application`.
Use the [domain index](../domain/source-index.md) for the pinned revision,
imports, fixtures and domain failure semantics. Do not copy this architecture
into a new use case. These are historical sources with adapted tests.

## Select a single action

Match the requested family and operation below. Before reproducing it, read
all files in that row and the base that the contract actually extends.
For an action test also read [UseCaseTest](../../assets/application/src/test/java/com/robsonkades/admin/catalogo/application/UseCaseTest.java).
For base comparisons use the named file directly.

- Input and return value → [UseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/UseCase.java).
- Input and no return value → [UnitUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/UnitUseCase.java).
- No input → [NullaryUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/NullaryUseCase.java).
  None of the listed actions requires it.

- **castmember/create**
  [CreateCastMemberCommand](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/castmember/create/CreateCastMemberCommand.java),
  [CreateCastMemberOutput](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/castmember/create/CreateCastMemberOutput.java),
  [CreateCastMemberUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/castmember/create/CreateCastMemberUseCase.java),
  [DefaultCreateCastMemberUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/castmember/create/DefaultCreateCastMemberUseCase.java),
  [CreateCastMemberUseCaseTest](../../assets/application/src/test/java/com/robsonkades/admin/catalogo/application/castmember/create/CreateCastMemberUseCaseTest.java).
- **castmember/delete**
  [DefaultDeleteCastMemberUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/castmember/delete/DefaultDeleteCastMemberUseCase.java),
  [DeleteCastMemberUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/castmember/delete/DeleteCastMemberUseCase.java),
  [DeleteCastMemberUseCaseTest](../../assets/application/src/test/java/com/robsonkades/admin/catalogo/application/castmember/delete/DeleteCastMemberUseCaseTest.java).
- **castmember/retrieve/get**
  [CastMemberOutput](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/castmember/retrieve/get/CastMemberOutput.java),
  [DefaultGetCastMemberByIdUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/castmember/retrieve/get/DefaultGetCastMemberByIdUseCase.java),
  [GetCastMemberByIdUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/castmember/retrieve/get/GetCastMemberByIdUseCase.java),
  [GetCastMemberByIdUseCaseTest](../../assets/application/src/test/java/com/robsonkades/admin/catalogo/application/castmember/retrieve/get/GetCastMemberByIdUseCaseTest.java).
- **castmember/retrieve/list**
  [CastMemberListOutput](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/castmember/retrieve/list/CastMemberListOutput.java),
  [DefaultListCastMembersUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/castmember/retrieve/list/DefaultListCastMembersUseCase.java),
  [ListCastMembersUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/castmember/retrieve/list/ListCastMembersUseCase.java),
  [ListCastMembersUseCaseTest](../../assets/application/src/test/java/com/robsonkades/admin/catalogo/application/castmember/retrieve/list/ListCastMembersUseCaseTest.java).
- **castmember/update**
  [DefaultUpdateCastMemberUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/castmember/update/DefaultUpdateCastMemberUseCase.java),
  [UpdateCastMemberCommand](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/castmember/update/UpdateCastMemberCommand.java),
  [UpdateCastMemberOutput](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/castmember/update/UpdateCastMemberOutput.java),
  [UpdateCastMemberUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/castmember/update/UpdateCastMemberUseCase.java),
  [UpdateCastMemberUseCaseTest](../../assets/application/src/test/java/com/robsonkades/admin/catalogo/application/castmember/update/UpdateCastMemberUseCaseTest.java).
- **category/create**
  [CreateCategoryCommand](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/category/create/CreateCategoryCommand.java),
  [CreateCategoryOutput](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/category/create/CreateCategoryOutput.java),
  [CreateCategoryUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/category/create/CreateCategoryUseCase.java),
  [DefaultCreateCategoryUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/category/create/DefaultCreateCategoryUseCase.java),
  [CreateCategoryUseCaseTest](../../assets/application/src/test/java/com/robsonkades/admin/catalogo/application/category/create/CreateCategoryUseCaseTest.java).
- **category/delete**
  [DefaultDeleteCategoryUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/category/delete/DefaultDeleteCategoryUseCase.java),
  [DeleteCategoryUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/category/delete/DeleteCategoryUseCase.java),
  [DeleteCategoryUseCaseTest](../../assets/application/src/test/java/com/robsonkades/admin/catalogo/application/category/delete/DeleteCategoryUseCaseTest.java).
- **category/retrieve/get**
  [CategoryOutput](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/category/retrieve/get/CategoryOutput.java),
  [DefaultGetCategoryByIdUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/category/retrieve/get/DefaultGetCategoryByIdUseCase.java),
  [GetCategoryByIdUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/category/retrieve/get/GetCategoryByIdUseCase.java),
  [GetCategoryByIdUseCaseTest](../../assets/application/src/test/java/com/robsonkades/admin/catalogo/application/category/retrieve/get/GetCategoryByIdUseCaseTest.java).
- **category/retrieve/list**
  [CategoryListOutput](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/category/retrieve/list/CategoryListOutput.java),
  [DefaultListCategoriesUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/category/retrieve/list/DefaultListCategoriesUseCase.java),
  [ListCategoriesUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/category/retrieve/list/ListCategoriesUseCase.java),
  [ListCategoriesUseCaseTest](../../assets/application/src/test/java/com/robsonkades/admin/catalogo/application/category/retrieve/list/ListCategoriesUseCaseTest.java).
- **category/update**
  [DefaultUpdateCategoryUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/category/update/DefaultUpdateCategoryUseCase.java),
  [UpdateCategoryCommand](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/category/update/UpdateCategoryCommand.java),
  [UpdateCategoryOutput](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/category/update/UpdateCategoryOutput.java),
  [UpdateCategoryUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/category/update/UpdateCategoryUseCase.java),
  [UpdateCategoryUseCaseTest](../../assets/application/src/test/java/com/robsonkades/admin/catalogo/application/category/update/UpdateCategoryUseCaseTest.java).
- **genre/create**
  [CreateGenreCommand](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/genre/create/CreateGenreCommand.java),
  [CreateGenreOutput](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/genre/create/CreateGenreOutput.java),
  [CreateGenreUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/genre/create/CreateGenreUseCase.java),
  [DefaultCreateGenreUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/genre/create/DefaultCreateGenreUseCase.java),
  [CreateGenreUseCaseTest](../../assets/application/src/test/java/com/robsonkades/admin/catalogo/application/genre/create/CreateGenreUseCaseTest.java).
- **genre/delete**
  [DefaultDeleteGenreUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/genre/delete/DefaultDeleteGenreUseCase.java),
  [DeleteGenreUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/genre/delete/DeleteGenreUseCase.java),
  [DeleteGenreUseCaseTest](../../assets/application/src/test/java/com/robsonkades/admin/catalogo/application/genre/delete/DeleteGenreUseCaseTest.java).
- **genre/retrieve/get**
  [DefaultGetGenreByIdUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/genre/retrieve/get/DefaultGetGenreByIdUseCase.java),
  [GenreOutput](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/genre/retrieve/get/GenreOutput.java),
  [GetGenreByIdUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/genre/retrieve/get/GetGenreByIdUseCase.java),
  [GetGenreByIdUseCaseTest](../../assets/application/src/test/java/com/robsonkades/admin/catalogo/application/genre/retrieve/get/GetGenreByIdUseCaseTest.java).
- **genre/retrieve/list**
  [DefaultListGenreUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/genre/retrieve/list/DefaultListGenreUseCase.java),
  [GenreListOutput](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/genre/retrieve/list/GenreListOutput.java),
  [ListGenreUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/genre/retrieve/list/ListGenreUseCase.java),
  [ListGenreUseCaseTest](../../assets/application/src/test/java/com/robsonkades/admin/catalogo/application/genre/retrieve/list/ListGenreUseCaseTest.java).
- **genre/update**
  [DefaultUpdateGenreUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/genre/update/DefaultUpdateGenreUseCase.java),
  [UpdateGenreCommand](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/genre/update/UpdateGenreCommand.java),
  [UpdateGenreOutput](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/genre/update/UpdateGenreOutput.java),
  [UpdateGenreUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/genre/update/UpdateGenreUseCase.java),
  [UpdateGenreUseCaseTest](../../assets/application/src/test/java/com/robsonkades/admin/catalogo/application/genre/update/UpdateGenreUseCaseTest.java).
- **video/create**
  [CreateVideoCommand](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/create/CreateVideoCommand.java),
  [CreateVideoOutput](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/create/CreateVideoOutput.java),
  [CreateVideoUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/create/CreateVideoUseCase.java),
  [DefaultCreateVideoUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/create/DefaultCreateVideoUseCase.java),
  [CreateVideoUseCaseTest](../../assets/application/src/test/java/com/robsonkades/admin/catalogo/application/video/create/CreateVideoUseCaseTest.java).
- **video/delete**
  [DefaultDeleteVideoUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/delete/DefaultDeleteVideoUseCase.java),
  [DeleteVideoUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/delete/DeleteVideoUseCase.java),
  [DeleteVideoUseCaseTest](../../assets/application/src/test/java/com/robsonkades/admin/catalogo/application/video/delete/DeleteVideoUseCaseTest.java).
- **video/media/get**
  [DefaultGetMediaUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/media/get/DefaultGetMediaUseCase.java),
  [GetMediaCommand](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/media/get/GetMediaCommand.java),
  [GetMediaUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/media/get/GetMediaUseCase.java),
  [MediaOutput](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/media/get/MediaOutput.java),
  [GetMediaUseCaseTest](../../assets/application/src/test/java/com/robsonkades/admin/catalogo/application/video/media/get/GetMediaUseCaseTest.java).
- **video/media/update**
  [DefaultUpdateMediaStatusUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/media/update/DefaultUpdateMediaStatusUseCase.java),
  [UpdateMediaStatusCommand](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/media/update/UpdateMediaStatusCommand.java),
  [UpdateMediaStatusUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/media/update/UpdateMediaStatusUseCase.java),
  [UpdateMediaStatusUseCaseTest](../../assets/application/src/test/java/com/robsonkades/admin/catalogo/application/video/media/update/UpdateMediaStatusUseCaseTest.java).
- **video/media/upload**
  [DefaultUploadMediaUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/media/upload/DefaultUploadMediaUseCase.java),
  [UploadMediaCommand](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/media/upload/UploadMediaCommand.java),
  [UploadMediaOutput](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/media/upload/UploadMediaOutput.java),
  [UploadMediaUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/media/upload/UploadMediaUseCase.java),
  [UploadMediaUseCaseTest](../../assets/application/src/test/java/com/robsonkades/admin/catalogo/application/video/media/upload/UploadMediaUseCaseTest.java).
- **video/retrieve/get**
  [DefaultGetVideoByIdUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/retrieve/get/DefaultGetVideoByIdUseCase.java),
  [GetVideoByIdUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/retrieve/get/GetVideoByIdUseCase.java),
  [VideoOutput](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/retrieve/get/VideoOutput.java),
  [GetVideoByIdUseCaseTest](../../assets/application/src/test/java/com/robsonkades/admin/catalogo/application/video/retrieve/get/GetVideoByIdUseCaseTest.java).
- **video/retrieve/list**
  [DefaultListVideosUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/retrieve/list/DefaultListVideosUseCase.java),
  [ListVideosUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/retrieve/list/ListVideosUseCase.java),
  [VideoListOutput](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/retrieve/list/VideoListOutput.java),
  [ListVideoUseCaseTest](../../assets/application/src/test/java/com/robsonkades/admin/catalogo/application/video/retrieve/list/ListVideoUseCaseTest.java).
- **video/update**
  [DefaultUpdateVideoUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/update/DefaultUpdateVideoUseCase.java),
  [UpdateVideoCommand](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/update/UpdateVideoCommand.java),
  [UpdateVideoOutput](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/update/UpdateVideoOutput.java),
  [UpdateVideoUseCase](../../assets/application/src/main/java/com/robsonkades/admin/catalogo/application/video/update/UpdateVideoUseCase.java),
  [UpdateVideoUseCaseTest](../../assets/application/src/test/java/com/robsonkades/admin/catalogo/application/video/update/UpdateVideoUseCaseTest.java).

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
