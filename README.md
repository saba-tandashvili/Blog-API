# Blog Platform API

ბლოგპლატფორმის REST API, შექმნილი Node.js, Express-ის, PostgreSQL-ისა და Prisma-ს გამოყენებით.

## გაშვება ლოკალურად

საჭიროა Node.js 18+ და PostgreSQL.

1. დააკოპირეთ `.env.example` ფაილი სახელით `.env` (`Copy-Item .env.example .env`) და შეავსეთ `DATABASE_URL` თქვენი PostgreSQL კავშირის მონაცემებით. პაროლში URL-სპეციალური სიმბოლოები, მაგალითად `@` და `#`, encode-ით შეცვალეთ (`%40`, `%23`). `JWT_SECRET`-ისთვის მიუთითეთ მინიმუმ 24 სიმბოლოსგან შემდგარი შემთხვევითი მნიშვნელობა.
2. დააყენეთ დამოკიდებულებები:

   ```sh
   npm install
   ```

3. შექმენით Prisma Client და მონაცემთა ბაზის ცხრილები:

   ```sh
   npm run db:generate
   npm run db:push
   ```

4. სურვილისამებრ, `.env`-ში მიუთითეთ `ADMIN_EMAIL` და მინიმუმ 12 სიმბოლოსგან შემდგარი `ADMIN_PASSWORD`, შემდეგ გაუშვით:

   ```sh
   npm run db:seed
   ```

5. გაუშვით სერვერი:

   ```sh
   npm run dev
   ```

ვებგვერდი ხელმისაწვდომია `http://localhost:3000`-ზე (`npm run dev`-ის შემდეგ). იქიდან შეგიძლიათ პოსტების ნახვა და ძიება, ანგარიშის შექმნა/შესვლა, პოსტის გამოქვეყნება და კომენტარის დამატება. თუ stories არ იტვირთება, გადაამოწმეთ, რომ PostgreSQL გაშვებულია და `.env`-ში `DATABASE_URL`-ის პაროლი და ბაზის სახელი სწორია. Swagger დოკუმენტაციაა `/docs`, OpenAPI JSON — `/api/openapi.json`, ხოლო სერვერის შემოწმება — `/health`.

## ავტორიზაცია

ანგარიში შექმენით ან სისტემაში შედით `/api/auth/register` და `/api/auth/login` endpoint-ებით. დაცულ endpoint-ებს გაუგზავნეთ მიღებული JWT `Authorization: Bearer <token>` სათაურით. რეგისტრაცია ყოველთვის ქმნის ჩვეულებრივ მომხმარებელს; ადმინისტრატორის შესაქმნელად გამოიყენეთ seed ბრძანება.

## Endpoint-ები

| მეთოდი | მისამართი | წვდომა |
| --- | --- | --- |
| POST | `/api/auth/register` | საჯარო |
| POST | `/api/auth/login` | საჯარო |
| POST | `/api/auth/forgot-password` | საჯარო |
| POST | `/api/auth/reset-password` | საჯარო |
| GET | `/api/users/me` | ავტორიზებული |
| PATCH | `/api/users/update` | ავტორიზებული |
| GET | `/api/posts` | საჯარო; `page`, `limit`, `search` |
| POST | `/api/posts` | ავტორიზებული |
| GET | `/api/posts/:id` | საჯარო |
| PATCH | `/api/posts/:id` | ავტორი ან admin |
| DELETE | `/api/posts/:id` | ავტორი ან admin |
| GET | `/api/comments/:postId` | საჯარო |
| POST | `/api/comments/:postId` | ავტორიზებული |
| PATCH | `/api/comments/:id` | ავტორი ან admin |
| DELETE | `/api/comments/:id` | ავტორი ან admin |

სურათის ასატვირთად გამოიყენეთ `multipart/form-data` და `profileImage` ან `image` ველი. დაშვებულია JPEG, PNG, WebP და GIF; ნაგულისხმევი მაქსიმალური ზომაა 5 MB. ატვირთული ფაილები ხელმისაწვდომია `/uploads` მისამართზე.

## პაროლის აღდგენა

ელფოსტის გასაგზავნად `.env`-ში შეავსეთ SMTP პარამეტრები. SMTP-ის გარეშე, development რეჟიმში, `/api/auth/forgot-password` პასუხში მიიღებთ სატესტო `developmentToken`-ს. აღდგენის ტოკენი 30 წუთში იწურება და მონაცემთა ბაზაში ჰეშირებული სახით ინახება. წერილში მოცემული ბმულის გამოსაყენებლად მიუთითეთ `FRONTEND_URL` და შექმენით შესაბამისი პაროლის აღდგენის გვერდი.

## განთავსება Render-ზე

პროექტში არის `render.yaml` Blueprint. ატვირთეთ საქაღალდე GitHub-ზე, Render-ში აირჩიეთ **New → Blueprint**, დააკავშირეთ რეპოზიტორია და შეავსეთ მოთხოვნილი admin და SMTP პარამეტრები. განთავსებისას ავტომატურად შეიქმნება PostgreSQL ბაზა, გენერირდება Prisma Client, აიწევა სქემა და შეიქმნება admin ანგარიში. `FRONTEND_URL` მიუთითეთ თქვენი ვებ-კლიენტის მისამართზე. Render-ის დროებით ფაილურ სისტემაში ატვირთული სურათები მუდმივად არ ინახება, ამიტომ production-ში გამოიყენეთ გარე/object storage ან მუდმივი დისკი.

`npm start`-ით გაშვებისას აუცილებელია `DATABASE_URL` და მინიმუმ 24 სიმბოლოსგან შემდგარი `JWT_SECRET`. ატვირთვის ზომის შეცვლა შესაძლებელია `MAX_FILE_SIZE_MB` ცვლადით.
"# Blog-API" 
