# 需 pip install duckdb；在資料夾內執行，產出 jp_food.parquet（不入 git）
import duckdb,time
c=duckdb.connect();c.execute("install httpfs;install spatial;load httpfs;load spatial;set s3_region='us-west-2';set enable_progress_bar=false")
P="read_parquet('s3://overturemaps-us-west-2/release/2026-11-18.0/theme=places/type=place/*',hive_partitioning=1)"
t=time.time()
c.execute(f"""copy (select id, bbox.xmin lon,bbox.ymin lat,confidence,websites[1] web,socials[1] social,phones[1] tel,brand.names.primary brand,
 addresses[1].freeform addr,addresses[1].locality loc,addresses[1].postcode zip,addresses[1].region region,names.primary name,operating_status st,basic_category cat,taxonomy.primary tx,taxonomy.hierarchy h,taxonomy.alternates alt,
 list_distinct([s.dataset for s in sources]) ds, list_distinct([s.license for s in sources]) lic
 from {P} where bbox.xmin between 122.9 and 146 and bbox.ymin between 24 and 45.6 and addresses[1].country='JP' and list_contains(taxonomy.hierarchy,'food_and_drink')) to 'jp_food.parquet' (format parquet)""")
print(time.time()-t)
